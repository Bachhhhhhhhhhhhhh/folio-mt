import { NextResponse, type NextRequest } from 'next/server';
import { CASE_CATEGORIES, ORIGINAL_FRAMEWORKS } from '@folio/domain';
import { resolveCurrentSession } from '@/lib/server/auth';

export async function GET(request: NextRequest) {
  const { session, engine } = await resolveCurrentSession();
  if (!session || session.membershipStatus !== 'active') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const category = request.nextUrl.searchParams.get('category');

  const data = await engine.asUser(session, async (tx) => {
    const params: unknown[] = [];
    let where = 'WHERE c.published = TRUE';
    if (category && category !== 'all') {
      params.push(category);
      where += ` AND c.category = $${params.length}`;
    }

    const casesRes = await tx.query(
      `SELECT
         c.id, c.slug, c.title, c.category, c.industry, c.format, c.difficulty,
         c.estimated_minutes, c.provenance_label,
         ca.id AS latest_attempt_id, ca.status AS attempt_status, ca.updated_at::text AS attempt_updated_at
       FROM public.cases c
       LEFT JOIN LATERAL (
         SELECT id, status, updated_at
         FROM public.case_attempts
         WHERE case_id = c.id AND owner_id = auth.uid()
         ORDER BY updated_at DESC
         LIMIT 1
       ) ca ON TRUE
       ${where}
       ORDER BY c.created_at ASC`,
      params
    );

    return {
      categories: CASE_CATEGORIES,
      frameworks: ORIGINAL_FRAMEWORKS,
      cases: casesRes.rows,
    };
  });

  return NextResponse.json(data);
}
