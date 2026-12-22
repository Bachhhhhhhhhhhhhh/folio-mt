import { NextResponse, type NextRequest } from 'next/server';
import {
  normalizeVietnamese,
  NoteSaveSchema,
  sanitizeMarkdown,
} from '@folio/domain';
import { resolveCurrentSession } from '@/lib/server/auth';

export async function GET(request: NextRequest) {
  const { session, engine } = await resolveCurrentSession();
  if (!session || session.membershipStatus !== 'active') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const q = normalizeVietnamese(request.nextUrl.searchParams.get('q') ?? '');

  const notes = await engine.asUser(session, async (tx) => {
    const params: unknown[] = [];
    let where = '';
    if (q) {
      params.push(`%${q}%`);
      where = `WHERE search_norm LIKE $1`;
    }
    const res = await tx.query(
      `SELECT id, owner_id, document_id, title, content_md, tags, round_number,
              version, created_at::text, updated_at::text,
              (owner_id = auth.uid()) AS is_owner
       FROM public.notes
       ${where}
       ORDER BY updated_at DESC`,
      params
    );
    return res.rows;
  });

  return NextResponse.json({ notes });
}

export async function POST(request: NextRequest) {
  const { session, engine } = await resolveCurrentSession();
  if (!session || session.membershipStatus !== 'active') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  if (body?.action === 'delete' && typeof body?.id === 'string') {
    await engine.asUser(session, (tx) =>
      tx.query('DELETE FROM public.notes WHERE id = $1 AND owner_id = auth.uid()', [body.id])
    );
    return NextResponse.json({ ok: true });
  }

  const parsed = NoteSaveSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Ghi chú chưa hợp lệ.' },
      { status: 400 }
    );
  }
  const d = parsed.data;
  const cleanTitle = sanitizeMarkdown(d.title);
  const cleanContent = sanitizeMarkdown(d.contentMd);

  const outcome = await engine.asUser(session, async (tx) => {
    if (d.id) {
      const existingRes = await tx.query<{
        id: string;
        version: number;
        title: string;
        content_md: string;
        updated_at: string;
      }>(
        'SELECT id, version, title, content_md, updated_at::text FROM public.notes WHERE id = $1 AND owner_id = auth.uid() FOR UPDATE',
        [d.id]
      );
      const existing = existingRes.rows[0];
      if (!existing) {
        return { kind: 'not_found' as const };
      }

      // Optimistic concurrency check: never silently overwrite another device's newer edit!
      if (
        d.expectedVersion !== undefined &&
        !d.forceOverwrite &&
        existing.version !== d.expectedVersion
      ) {
        return {
          kind: 'conflict' as const,
          serverNote: existing,
        };
      }

      const upd = await tx.query(
        `UPDATE public.notes
         SET title = $1,
             content_md = $2,
             tags = $3::text[],
             round_number = $4,
             document_id = $5,
             version = version + 1,
             updated_at = now()
         WHERE id = $6 AND owner_id = auth.uid()
         RETURNING id, owner_id, document_id, title, content_md, tags, round_number, version, updated_at::text`,
        [
          cleanTitle,
          cleanContent,
          d.tags,
          d.roundNumber ?? null,
          d.documentId ?? null,
          d.id,
        ]
      );
      return { kind: 'saved' as const, note: upd.rows[0] };
    }

    const ins = await tx.query(
      `INSERT INTO public.notes (owner_id, document_id, title, content_md, tags, round_number)
       VALUES ($1, $2, $3, $4, $5::text[], $6)
       RETURNING id, owner_id, document_id, title, content_md, tags, round_number, version, updated_at::text`,
      [
        session.userId,
        d.documentId ?? null,
        cleanTitle,
        cleanContent,
        d.tags,
        d.roundNumber ?? null,
      ]
    );
    return { kind: 'saved' as const, note: ins.rows[0] };
  });

  if (outcome.kind === 'not_found') {
    return NextResponse.json({ error: 'NOTE_NOT_FOUND' }, { status: 404 });
  }

  if (outcome.kind === 'conflict') {
    return NextResponse.json(
      {
        error: 'VERSION_CONFLICT',
        message:
          'Ghi chú này vừa được cập nhật từ một tab hoặc thiết bị khác. Hãy chọn giữ cả hai bản hoặc ghi đè.',
        serverNote: outcome.serverNote,
      },
      { status: 409 }
    );
  }

  return NextResponse.json({ ok: true, note: outcome.note });
}
