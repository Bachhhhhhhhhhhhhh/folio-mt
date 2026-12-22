import { NextResponse, type NextRequest } from 'next/server';
import {
  ApplicationUpsertSchema,
  normalizeVietnamese,
  sanitizeMarkdown,
} from '@folio/domain';
import { resolveCurrentSession } from '@/lib/server/auth';

export async function GET(request: NextRequest) {
  const { session, engine } = await resolveCurrentSession();
  if (!session || session.membershipStatus !== 'active') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const q = normalizeVietnamese(request.nextUrl.searchParams.get('q') ?? '');
  const market = request.nextUrl.searchParams.get('market');

  const data = await engine.asUser(session, async (tx) => {
    const params: unknown[] = [];
    const clauses: string[] = ['1=1'];
    if (q) {
      params.push(`%${q}%`);
      clauses.push(`(p.search_norm LIKE $${params.length} OR public.vn_normalize(c.name) LIKE $${params.length})`);
    }
    if (market && market !== 'all') {
      params.push(market);
      clauses.push(`p.market = $${params.length}`);
    }

    const [programsRes, appsRes] = await Promise.all([
      tx.query(
        `SELECT
           p.id, p.program_key, p.program_name, p.cohort, p.market, p.industry,
           p.cycle, p.program_type, p.original_open_text, p.original_deadline_text,
           p.original_status_text, p.start_text, p.gpa_requirement, p.functions_tracks,
           p.eligibility_notes, p.opening_date::text, p.deadline_date::text,
           p.date_precision, p.timezone, p.official_portal_url, p.source_tab_name,
           p.source_reviewed_at::text, p.verification_status, p.rounds_summary,
           c.name AS company_name, c.slug AS company_slug, c.overview AS company_overview
         FROM public.programs p
         JOIN public.companies c ON c.id = p.company_id
         WHERE ${clauses.join(' AND ')}
         ORDER BY
           CASE WHEN p.market LIKE '%Việt Nam%' THEN 0 ELSE 1 END,
           c.name ASC`,
        params
      ),
      tx.query(
        `SELECT id, program_id, status, priority, target_track, personal_deadline::text,
                private_note, updated_at::text
         FROM public.user_applications
         ORDER BY updated_at DESC`
      ),
    ]);

    return {
      programs: programsRes.rows,
      applications: appsRes.rows,
    };
  });

  return NextResponse.json(data);
}

export async function POST(request: NextRequest) {
  const { session, engine } = await resolveCurrentSession();
  if (!session || session.membershipStatus !== 'active') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  if (body?.action === 'remove' && typeof body?.programId === 'string') {
    await engine.asUser(session, (tx) =>
      tx.query('DELETE FROM public.user_applications WHERE program_id = $1', [body.programId])
    );
    return NextResponse.json({ ok: true });
  }

  const parsed = ApplicationUpsertSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Trạng thái hồ sơ không hợp lệ.' }, { status: 400 });
  }
  const d = parsed.data;

  const row = await engine.asUser(session, async (tx) => {
    const res = await tx.query(
      `INSERT INTO public.user_applications (
        owner_id, program_id, status, priority, target_track, personal_deadline, private_note, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, now())
      ON CONFLICT (owner_id, program_id) DO UPDATE SET
        status = EXCLUDED.status,
        priority = EXCLUDED.priority,
        target_track = EXCLUDED.target_track,
        personal_deadline = EXCLUDED.personal_deadline,
        private_note = EXCLUDED.private_note,
        updated_at = now()
      RETURNING id, program_id, status, priority, target_track, personal_deadline::text, private_note, updated_at::text`,
      [
        session.userId,
        d.programId,
        d.status,
        d.priority,
        d.targetTrack ? sanitizeMarkdown(d.targetTrack) : null,
        d.personalDeadline || null,
        sanitizeMarkdown(d.privateNote),
      ]
    );
    return res.rows[0];
  });

  return NextResponse.json({ ok: true, application: row });
}
