import { NextResponse, type NextRequest } from 'next/server';
import { CV_CHECKLIST_ITEMS, sanitizeMarkdown, StarStorySchema } from '@folio/domain';
import { resolveCurrentSession } from '@/lib/server/auth';

export async function GET() {
  const { session, engine } = await resolveCurrentSession();
  if (!session || session.membershipStatus !== 'active') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const data = await engine.asUser(session, async (tx) => {
    const [qRes, starRes, cvRes] = await Promise.all([
      tx.query(
        `SELECT id, competency, round_type, prompt_vi, prompt_en, rubric_points
         FROM public.interview_questions ORDER BY created_at ASC`
      ),
      tx.query(
        `SELECT id, title, competency_tags, situation_md, task_md, action_md, result_md,
                metrics_evidence, follow_up_qa, self_rating, version, updated_at::text
         FROM public.star_stories ORDER BY updated_at DESC`
      ),
      tx.query(
        `SELECT target_function, checklist_state, private_cv_filename, private_cv_mime,
                private_cv_bytes, private_notes, updated_at::text
         FROM public.cv_profiles WHERE owner_id = $1`,
        [session.userId]
      ),
    ]);

    return {
      questions: qRes.rows,
      starStories: starRes.rows,
      cvChecklistItems: CV_CHECKLIST_ITEMS,
      cvProfile: cvRes.rows[0] ?? {
        target_function: 'General Management / Commercial',
        checklist_state: {},
        private_cv_filename: null,
        private_notes: '',
      },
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

  if (body?.action === 'upsert_star') {
    const parsed = StarStorySchema.safeParse(body.story ?? body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Câu chuyện STAR chưa hợp lệ.' },
        { status: 400 }
      );
    }
    const s = parsed.data;
    const saved = await engine.asUser(session, async (tx) => {
      if (s.id) {
        const res = await tx.query(
          `UPDATE public.star_stories
           SET title = $1, competency_tags = $2::text[], situation_md = $3, task_md = $4,
               action_md = $5, result_md = $6, metrics_evidence = $7, follow_up_qa = $8,
               self_rating = $9, version = version + 1, updated_at = now()
           WHERE id = $10
           RETURNING *`,
          [
            sanitizeMarkdown(s.title),
            s.competencyTags,
            sanitizeMarkdown(s.situationMd),
            sanitizeMarkdown(s.taskMd),
            sanitizeMarkdown(s.actionMd),
            sanitizeMarkdown(s.resultMd),
            sanitizeMarkdown(s.metricsEvidence),
            sanitizeMarkdown(s.followUpQa),
            s.selfRating ?? null,
            s.id,
          ]
        );
        return res.rows[0];
      }
      const res = await tx.query(
        `INSERT INTO public.star_stories (
          owner_id, title, competency_tags, situation_md, task_md, action_md,
          result_md, metrics_evidence, follow_up_qa, self_rating
        ) VALUES ($1, $2, $3::text[], $4, $5, $6, $7, $8, $9, $10)
        RETURNING *`,
        [
          session.userId,
          sanitizeMarkdown(s.title),
          s.competencyTags,
          sanitizeMarkdown(s.situationMd),
          sanitizeMarkdown(s.taskMd),
          sanitizeMarkdown(s.actionMd),
          sanitizeMarkdown(s.resultMd),
          sanitizeMarkdown(s.metricsEvidence),
          sanitizeMarkdown(s.followUpQa),
          s.selfRating ?? null,
        ]
      );
      return res.rows[0];
    });
    return NextResponse.json({ ok: true, story: saved });
  }

  if (body?.action === 'delete_star' && typeof body?.storyId === 'string') {
    await engine.asUser(session, (tx) =>
      tx.query('DELETE FROM public.star_stories WHERE id = $1', [body.storyId])
    );
    return NextResponse.json({ ok: true });
  }

  if (body?.action === 'save_cv_checklist') {
    const targetFunction =
      typeof body?.targetFunction === 'string'
        ? sanitizeMarkdown(body.targetFunction).slice(0, 120)
        : 'General Management / Commercial';
    const checklistState =
      body?.checklistState && typeof body.checklistState === 'object' ? body.checklistState : {};
    const privateNotes =
      typeof body?.privateNotes === 'string' ? sanitizeMarkdown(body.privateNotes).slice(0, 4000) : '';

    const saved = await engine.asUser(session, async (tx) => {
      const res = await tx.query(
        `INSERT INTO public.cv_profiles (owner_id, target_function, checklist_state, private_notes, updated_at)
         VALUES ($1, $2, $3::jsonb, $4, now())
         ON CONFLICT (owner_id) DO UPDATE SET
           target_function = EXCLUDED.target_function,
           checklist_state = EXCLUDED.checklist_state,
           private_notes = EXCLUDED.private_notes,
           updated_at = now()
         RETURNING target_function, checklist_state, private_cv_filename, private_cv_bytes, private_notes, updated_at::text`,
        [session.userId, targetFunction, JSON.stringify(checklistState), privateNotes]
      );
      return res.rows[0];
    });
    return NextResponse.json({ ok: true, cvProfile: saved });
  }

  return NextResponse.json({ error: 'UNSUPPORTED_ACTION' }, { status: 400 });
}
