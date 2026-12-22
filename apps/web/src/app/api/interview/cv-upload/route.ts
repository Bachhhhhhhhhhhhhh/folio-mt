import { NextResponse, type NextRequest } from 'next/server';
import {
  createSignedStorageToken,
  MAX_CV_BYTES,
  verifySignedStorageToken,
} from '@folio/data/server';
import {
  getStorageSigningSecret,
  resolveCurrentSession,
} from '@/lib/server/auth';
import { getCvStorage } from '@/lib/server/cv-storage';

export async function POST(request: NextRequest) {
  const { session, engine } = await resolveCurrentSession();
  if (!session || session.membershipStatus !== 'active') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const form = await request.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'Vui lòng chọn tệp PDF hoặc DOCX hợp lệ.' }, { status: 400 });
  }

  if (file.size > MAX_CV_BYTES) {
    return NextResponse.json({ error: 'Tệp vượt quá giới hạn 5 MB.' }, { status: 413 });
  }
  const storage = await getCvStorage(session);
  let newKey: string | undefined;
  try {
    const bytes = Buffer.from(await file.arrayBuffer());
    const uploaded = await storage.put(file.name, bytes);
    newKey = uploaded.storageKey;
    const previousKey = await engine.asUser(session, async (tx) => {
      await tx.query('SELECT id FROM public.profiles WHERE id = $1 FOR UPDATE', [session.userId]);
      const prev = await tx.query<{ private_cv_storage_key: string | null }>(
        'SELECT private_cv_storage_key FROM public.cv_profiles WHERE owner_id = $1',
        [session.userId]
      );

        await tx.query(
          `INSERT INTO public.cv_profiles (
            owner_id, private_cv_filename, private_cv_storage_key, private_cv_mime, private_cv_bytes, private_cv_sha256, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, now())
          ON CONFLICT (owner_id) DO UPDATE SET
            private_cv_filename = EXCLUDED.private_cv_filename,
            private_cv_storage_key = EXCLUDED.private_cv_storage_key,
            private_cv_mime = EXCLUDED.private_cv_mime,
            private_cv_bytes = EXCLUDED.private_cv_bytes,
            private_cv_sha256 = EXCLUDED.private_cv_sha256,
            updated_at = now()`,
          [
            session.userId,
            uploaded.safeFilename,
            uploaded.storageKey,
            uploaded.mimeType,
            uploaded.byteSize,
            uploaded.sha256,
          ]
        );
        return prev.rows[0]?.private_cv_storage_key;
    });

    if (previousKey) {
      await storage.remove(previousKey).catch(() => console.error('FOLIO_CV_PREVIOUS_OBJECT_CLEANUP_FAILED'));
    }
    return NextResponse.json({
      ok: true,
      filename: uploaded.safeFilename,
      byteSize: uploaded.byteSize,
    });
  } catch (err) {
    if (newKey) {
      await storage.remove(newKey).catch(() => console.error('FOLIO_CV_OBJECT_CLEANUP_FAILED'));
    }
    const code = err instanceof Error ? err.message : 'UPLOAD_FAILED';
    if (newKey || code === 'CV_STORAGE_UPLOAD_FAILED') {
      return NextResponse.json({ error: 'Không thể lưu CV. Vui lòng thử lại.' }, { status: 503 });
    }
    const message = code.includes('TOO_LARGE')
      ? 'Tệp vượt quá giới hạn 5 MB.'
      : code.includes('MACRO')
        ? 'Tệp chứa macro thực thi bị chặn vì lý do an toàn.'
        : 'Chỉ chấp nhận tệp PDF hoặc DOCX chuẩn (đã kiểm tra magic bytes).';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function GET(request: NextRequest) {
  const { session, engine } = await resolveCurrentSession();
  if (!session || session.membershipStatus !== 'active') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const downloadToken = request.nextUrl.searchParams.get('token');
  const secret = getStorageSigningSecret();

  // Step 1: Without token -> issue short-lived signed download URL (120s TTL) for owner only
  if (!downloadToken) {
    const row = await engine.asUser(session, async (tx) => {
      const res = await tx.query<{
        private_cv_storage_key: string | null;
        private_cv_filename: string | null;
      }>(
        'SELECT private_cv_storage_key, private_cv_filename FROM public.cv_profiles WHERE owner_id = $1',
        [session.userId]
      );
      return res.rows[0];
    });

    if (!row?.private_cv_storage_key) {
      return NextResponse.json({ error: 'NO_PRIVATE_CV' }, { status: 404 });
    }

    const signed = createSignedStorageToken({
      storageKey: row.private_cv_storage_key,
      ownerId: session.userId,
      secret,
      ttlSeconds: 120,
    });

    return NextResponse.json({
      signedUrl: `/api/interview/cv-upload?token=${encodeURIComponent(signed.token)}`,
      expiresAtMs: signed.expiresAtMs,
    });
  }

  // Step 2: Verify short-lived signed token & owner match before streaming private bytes
  try {
    const storageKey = verifySignedStorageToken({
      token: downloadToken,
      requesterId: session.userId,
      secret,
    });
    const current = await engine.asUser(session, async (tx) => {
      const { rows } = await tx.query(
        'SELECT 1 FROM public.cv_profiles WHERE owner_id = $1 AND private_cv_storage_key = $2',
        [session.userId, storageKey]
      );
      return rows.length === 1;
    });
    if (!current) return NextResponse.json({ error: 'NO_PRIVATE_CV' }, { status: 404 });
    const storage = await getCvStorage(session);
    const bytes = await storage.read(storageKey);
    const isPdf = storageKey.endsWith('.pdf');
    return new NextResponse(bytes, {
      headers: {
        'Content-Type': isPdf
          ? 'application/pdf'
          : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'Content-Disposition': `attachment; filename="${storageKey.split('/').pop() ?? 'cv.pdf'}"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return NextResponse.json({ error: 'SIGNED_LINK_EXPIRED_OR_FORBIDDEN' }, { status: 403 });
  }
}

export async function DELETE() {
  const { session, engine } = await resolveCurrentSession();
  if (!session || session.membershipStatus !== 'active') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const storage = await getCvStorage(session);
  await engine.asUser(session, async (tx) => {
    await tx.query('SELECT id FROM public.profiles WHERE id = $1 FOR UPDATE', [session.userId]);
    const res = await tx.query<{ private_cv_storage_key: string | null }>(
      'SELECT private_cv_storage_key FROM public.cv_profiles WHERE owner_id = $1',
      [session.userId]
    );
    const key = res.rows[0]?.private_cv_storage_key;
    if (key) {
      await storage.remove(key);
    }
    await tx.query(
      `UPDATE public.cv_profiles
       SET private_cv_filename = NULL,
           private_cv_storage_key = NULL,
           private_cv_mime = NULL,
           private_cv_bytes = NULL,
           private_cv_sha256 = NULL,
           updated_at = now()
       WHERE owner_id = $1`,
      [session.userId]
    );
  });

  return NextResponse.json({ ok: true });
}
