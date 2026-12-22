import { NextResponse, type NextRequest } from 'next/server';
import { normalizeVietnamese } from '@folio/domain';
import { resolveCurrentSession } from '@/lib/server/auth';

export async function GET(request: NextRequest) {
  const { session, engine } = await resolveCurrentSession();
  if (!session || session.membershipStatus !== 'active') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const q = normalizeVietnamese(request.nextUrl.searchParams.get('q') ?? '');
  const roundFilter = request.nextUrl.searchParams.get('round');
  const difficultyFilter = request.nextUrl.searchParams.get('difficulty');
  const bookmarkedOnly = request.nextUrl.searchParams.get('bookmarked') === '1';

  const documents = await engine.asUser(session, async (tx) => {
    const params: unknown[] = [];
    const clauses: string[] = ['1=1'];

    if (q) {
      params.push(`%${q}%`);
      clauses.push(`d.search_norm LIKE $${params.length}`);
    }
    if (roundFilter && ['1', '2', '3', '4'].includes(roundFilter)) {
      params.push(Number(roundFilter));
      clauses.push(`d.round_number = $${params.length}`);
    }
    if (difficultyFilter && ['foundation', 'core', 'advanced'].includes(difficultyFilter)) {
      params.push(difficultyFilter);
      clauses.push(`d.difficulty = $${params.length}`);
    }
    if (bookmarkedOnly) {
      clauses.push('COALESCE(rp.bookmarked, FALSE) = TRUE');
    }

    const res = await tx.query(
      `SELECT
         d.id, d.slug, d.title, d.summary, d.category, d.round_number, d.company_tag,
         d.difficulty, d.tags, d.mime_type, d.page_count, d.is_scanned_notice,
         d.rights_status, d.visibility, d.external_drive_url, d.updated_at::text,
         COALESCE(rp.current_page, 1) AS current_page,
         COALESCE(rp.percent_complete, 0)::text AS percent_complete,
         COALESCE(rp.bookmarked, FALSE) AS bookmarked,
         rp.last_read_at::text
       FROM public.documents d
       LEFT JOIN public.reading_progress rp
         ON rp.document_id = d.id AND rp.owner_id = auth.uid()
       WHERE ${clauses.join(' AND ')}
       ORDER BY COALESCE(rp.bookmarked, FALSE) DESC, d.round_number ASC, d.title ASC`,
      params
    );
    return res.rows;
  });

  return NextResponse.json({ documents });
}
