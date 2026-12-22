import { NextResponse, type NextRequest } from 'next/server';
import {
  HighlightCreateSchema,
  ReadingProgressSchema,
  sanitizeMarkdown,
} from '@folio/domain';
import { resolveCurrentSession } from '@/lib/server/auth';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { session, engine } = await resolveCurrentSession();
  if (!session || session.membershipStatus !== 'active') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }
  const { id } = await context.params;

  const payload = await engine.asUser(session, async (tx) => {
    const docRes = await tx.query(
      `SELECT id, slug, title, summary, category, round_number, company_tag, difficulty,
              tags, mime_type, page_count, is_scanned_notice, rights_status, visibility,
              external_drive_url, sections, updated_at::text
       FROM public.documents
       WHERE id = $1`,
      [id]
    );
    const doc = docRes.rows[0];
    if (!doc) return null;

    const [progRes, highlightsRes, notesRes] = await Promise.all([
      tx.query(
        `SELECT current_page, total_pages, percent_complete::text, bookmarked, last_section_title, last_read_at::text
         FROM public.reading_progress WHERE document_id = $1`,
        [id]
      ),
      tx.query(
        `SELECT id, page_locator, original_page_label, quote_text, annotation_note, color_token, created_at::text
         FROM public.highlights WHERE document_id = $1 ORDER BY page_locator ASC, created_at DESC`,
        [id]
      ),
      tx.query(
        `SELECT id, title, content_md, version, updated_at::text
         FROM public.notes WHERE document_id = $1 ORDER BY updated_at DESC`,
        [id]
      ),
    ]);

    return {
      document: doc,
      progress: progRes.rows[0] ?? {
        current_page: 1,
        total_pages: Number((doc as { page_count?: number }).page_count ?? 1),
        percent_complete: '0',
        bookmarked: false,
      },
      highlights: highlightsRes.rows,
      notes: notesRes.rows,
    };
  });

  if (!payload) {
    return NextResponse.json({ error: 'NOT_FOUND_OR_RESTRICTED' }, { status: 404 });
  }

  return NextResponse.json(payload);
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { session, engine } = await resolveCurrentSession();
  if (!session || session.membershipStatus !== 'active') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }
  const { id } = await context.params;
  const body = await request.json().catch(() => ({}));

  if (body?.action === 'save_progress') {
    const parsed = ReadingProgressSchema.safeParse({ ...body, documentId: id });
    if (!parsed.success) {
      return NextResponse.json({ error: 'Dữ liệu tiến độ đọc không hợp lệ.' }, { status: 400 });
    }
    const pct = Math.min(
      100,
      Math.max(0, Math.round((parsed.data.currentPage / Math.max(1, parsed.data.totalPages)) * 100))
    );

    const saved = await engine.asUser(session, async (tx) => {
      const res = await tx.query(
        `INSERT INTO public.reading_progress (
          owner_id, document_id, current_page, total_pages, percent_complete, bookmarked, last_section_title, last_read_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, COALESCE($6, FALSE), $7, now(), now())
        ON CONFLICT (owner_id, document_id) DO UPDATE SET
          current_page = EXCLUDED.current_page,
          total_pages = EXCLUDED.total_pages,
          percent_complete = GREATEST(public.reading_progress.percent_complete, EXCLUDED.percent_complete),
          bookmarked = COALESCE($6, public.reading_progress.bookmarked),
          last_section_title = COALESCE(EXCLUDED.last_section_title, public.reading_progress.last_section_title),
          last_read_at = now(),
          updated_at = now()
        RETURNING *`,
        [
          session.userId,
          id,
          parsed.data.currentPage,
          parsed.data.totalPages,
          pct,
          parsed.data.bookmarked ?? null,
          parsed.data.lastSectionTitle ?? null,
        ]
      );
      return res.rows[0];
    });

    return NextResponse.json({ ok: true, progress: saved });
  }

  if (body?.action === 'add_highlight') {
    const parsed = HighlightCreateSchema.safeParse({ ...body, documentId: id });
    if (!parsed.success) {
      return NextResponse.json({ error: 'Trích dẫn highlight không hợp lệ.' }, { status: 400 });
    }
    const row = await engine.asUser(session, async (tx) => {
      const res = await tx.query(
        `INSERT INTO public.highlights (
          owner_id, document_id, page_locator, original_page_label, quote_text, annotation_note, color_token
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING *`,
        [
          session.userId,
          id,
          parsed.data.pageLocator,
          parsed.data.originalPageLabel ?? `Trang ${parsed.data.pageLocator}`,
          sanitizeMarkdown(parsed.data.quoteText),
          sanitizeMarkdown(parsed.data.annotationNote),
          parsed.data.colorToken,
        ]
      );
      return res.rows[0];
    });
    return NextResponse.json({ ok: true, highlight: row });
  }

  if (body?.action === 'delete_highlight' && typeof body?.highlightId === 'string') {
    await engine.asUser(session, (tx) =>
      tx.query('DELETE FROM public.highlights WHERE id = $1 AND document_id = $2', [
        body.highlightId,
        id,
      ])
    );
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'UNSUPPORTED_ACTION' }, { status: 400 });
}
