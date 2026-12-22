import { NextResponse, type NextRequest } from 'next/server';
import {
  createSignedStorageToken,
  deletePrivatePersonalDoc,
  readPrivatePersonalDoc,
  storePrivatePersonalDoc,
  verifySignedStorageToken,
} from '@folio/data/server';
import {
  getPrivateStorageRootDir,
  getStorageSigningSecret,
  resolveCurrentSession,
} from '@/lib/server/auth';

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

  try {
    const bytes = Buffer.from(await file.arrayBuffer());
    const storageRootDir = getPrivateStorageRootDir();
    const uploaded = storePrivatePersonalDoc({
      storageRootDir,
      ownerId: session.userId,
      originalFilename: file.name,
      bytes,
    });

    await engine.asUser(session, async (tx) => {
      // Remove previous private file if replaced
      const prev = await tx.query<{ private_cv_storage_key: string | null }>(
        'SELECT private_cv_storage_key FROM public.cv_profiles WHERE owner_id = $1',
        [session.userId]
      );
      const oldKey = prev.rows[0]?.private_cv_storage_key;
      if (oldKey) {
        try {
          deletePrivatePersonalDoc({
            storageRootDir,
            requesterId: session.userId,
            storageKey: oldKey,
          });
        } catch {
          // Ignore missing previous file
        }
      }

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
    });

    return NextResponse.json({
      ok: true,
      filename: uploaded.safeFilename,
      byteSize: uploaded.byteSize,
    });
  } catch (err) {
    const code = err instanceof Error ? err.message : 'UPLOAD_FAILED';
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
    const bytes = readPrivatePersonalDoc({
      storageRootDir: getPrivateStorageRootDir(),
      requesterId: session.userId,
      storageKey,
    });
    const isPdf = storageKey.endsWith('.pdf');
    return new NextResponse(new Uint8Array(bytes), {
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

  await engine.asUser(session, async (tx) => {
    const res = await tx.query<{ private_cv_storage_key: string | null }>(
      'SELECT private_cv_storage_key FROM public.cv_profiles WHERE owner_id = $1',
      [session.userId]
    );
    const key = res.rows[0]?.private_cv_storage_key;
    if (key) {
      deletePrivatePersonalDoc({
        storageRootDir: getPrivateStorageRootDir(),
        requesterId: session.userId,
        storageKey: key,
      });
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
