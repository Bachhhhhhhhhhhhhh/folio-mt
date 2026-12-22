import { NextResponse, type NextRequest } from 'next/server';
import { CaseAttemptSaveSchema, sanitizeMarkdown } from '@folio/domain';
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
    const caseRes = await tx.query(
      `SELECT id, slug, title, category, industry, format, difficulty,
              estimated_minutes, provenance_label, brief_md, exhibits, rubric_criteria
       FROM public.cases WHERE id = $1 AND published = TRUE`,
      [id]
    );
    const caseItem = caseRes.rows[0];
    if (!caseItem) return null;

    const attemptRes = await tx.query(
      `SELECT id, mode, status, step_structure_md, step_sizing_md, step_analysis_md,
              step_recommendation_md, self_scores, reflection_note, revealed_guide,
              version, started_at::text, submitted_at::text, updated_at::text
       FROM public.case_attempts
       WHERE case_id = $1
       ORDER BY updated_at DESC LIMIT 1`,
      [id]
    );

    return {
      caseItem,
      attempt: attemptRes.rows[0] ?? null,
    };
  });

  if (!payload) {
    return NextResponse.json({ error: 'CASE_NOT_FOUND' }, { status: 404 });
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
  const raw = await request.json().catch(() => ({}));
  const parsed = CaseAttemptSaveSchema.safeParse({ ...raw, caseId: id });
  if (!parsed.success) {
    return NextResponse.json({ error: 'Dữ liệu bản nháp Case không hợp lệ.' }, { status: 400 });
  }

  const d = parsed.data;

  const saved = await engine.asUser(session, async (tx) => {
    let attemptId = d.id;

    if (!attemptId) {
      const existing = await tx.query<{ id: string }>(
        'SELECT id FROM public.case_attempts WHERE case_id = $1 ORDER BY updated_at DESC LIMIT 1',
        [id]
      );
      attemptId = existing.rows[0]?.id;
    }

    if (attemptId) {
      await tx.query(
        `UPDATE public.case_attempts
         SET mode = $1,
             step_structure_md = $2,
             step_sizing_md = $3,
             step_analysis_md = $4,
             step_recommendation_md = $5,
             self_scores = COALESCE($6::jsonb, self_scores),
             reflection_note = COALESCE($7, reflection_note),
             version = version + 1,
             updated_at = now()
         WHERE id = $8`,
        [
          d.mode,
          sanitizeMarkdown(d.stepStructureMd),
          sanitizeMarkdown(d.stepSizingMd),
          sanitizeMarkdown(d.stepAnalysisMd),
          sanitizeMarkdown(d.stepRecommendationMd),
          d.selfScores ? JSON.stringify(d.selfScores) : null,
          d.reflectionNote !== undefined ? sanitizeMarkdown(d.reflectionNote) : null,
          attemptId,
        ]
      );
    } else {
      const ins = await tx.query<{ id: string }>(
        `INSERT INTO public.case_attempts (
          owner_id, case_id, mode, step_structure_md, step_sizing_md,
          step_analysis_md, step_recommendation_md, self_scores, reflection_note
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9)
        RETURNING id`,
        [
          session.userId,
          id,
          d.mode,
          sanitizeMarkdown(d.stepStructureMd),
          sanitizeMarkdown(d.stepSizingMd),
          sanitizeMarkdown(d.stepAnalysisMd),
          sanitizeMarkdown(d.stepRecommendationMd),
          JSON.stringify(d.selfScores ?? {}),
          sanitizeMarkdown(d.reflectionNote ?? ''),
        ]
      );
      attemptId = ins.rows[0]!.id;
    }

    if (d.submitFinal && attemptId) {
      const subRes = await tx.query(
        'SELECT * FROM public.submit_case_attempt($1, $2::jsonb, $3)',
        [
          attemptId,
          JSON.stringify(d.selfScores ?? {}),
          sanitizeMarkdown(d.reflectionNote ?? ''),
        ]
      );
      await tx.query(
        `INSERT INTO public.study_sessions (owner_id, round_number, activity_type, duration_seconds, reference_id)
         VALUES ($1, 4, 'case_lab', 1500, $2)`,
        [session.userId, attemptId]
      );
      return subRes.rows[0];
    }

    const latest = await tx.query('SELECT * FROM public.case_attempts WHERE id = $1', [attemptId]);
    return latest.rows[0];
  });

  return NextResponse.json({ ok: true, attempt: saved });
}
