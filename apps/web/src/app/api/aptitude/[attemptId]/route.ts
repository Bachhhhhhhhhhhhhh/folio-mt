import { NextResponse, type NextRequest } from 'next/server';
import {
  computeRemainingSeconds,
  QuizDraftUpdateSchema,
  QuizSubmitSchema,
  summarizeSkillAccuracy,
  type GradedQuestionItem,
} from '@folio/domain';
import { checkRateLimit, resolveCurrentSession } from '@/lib/server/auth';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ attemptId: string }> }
) {
  const { session, engine } = await resolveCurrentSession();
  if (!session || session.membershipStatus !== 'active') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }
  const { attemptId } = await context.params;

  const data = await engine.asUser(session, async (tx) => {
    const attRes = await tx.query<{
      id: string;
      question_set_id: string;
      mode: 'practice' | 'timed';
      status: 'in_progress' | 'submitted';
      started_at: string;
      deadline_at: string | null;
      submitted_at: string | null;
      draft_answers: Record<string, string>;
      flagged_questions: string[];
      score_correct: number | null;
      score_total: number | null;
      accuracy_pct: string | null;
      duration_seconds: number | null;
      graded_snapshot: { items?: GradedQuestionItem[]; late_past_deadline?: boolean } | null;
    }>(
      `SELECT id, question_set_id, mode, status, started_at::text, deadline_at::text,
              submitted_at::text, draft_answers, flagged_questions, score_correct,
              score_total, accuracy_pct::text, duration_seconds, graded_snapshot
       FROM public.quiz_attempts WHERE id = $1`,
      [attemptId]
    );
    const attempt = attRes.rows[0];
    if (!attempt) return null;

    const [setRes, qRes] = await Promise.all([
      tx.query(
        'SELECT id, title, category, description, time_limit_seconds, provenance_label FROM public.question_sets WHERE id = $1',
        [attempt.question_set_id]
      ),
      tx.query(
        `SELECT id, ordinal, skill_tag, prompt_text, exhibit_table, options, provenance_note
         FROM public.questions
         WHERE question_set_id = $1
         ORDER BY ordinal ASC`,
        [attempt.question_set_id]
      ),
    ]);

    const remainingSeconds =
      attempt.status === 'in_progress' ? computeRemainingSeconds(attempt.deadline_at) : 0;

    const skillBreakdown =
      attempt.status === 'submitted' && attempt.graded_snapshot?.items
        ? summarizeSkillAccuracy(attempt.graded_snapshot.items)
        : [];

    return {
      attempt,
      questionSet: setRes.rows[0],
      // Notice: public.questions NEVER contains correct_option_id; answer keys stay locked in private_grading until submit!
      questions: qRes.rows,
      remainingSeconds,
      skillBreakdown,
    };
  });

  if (!data) {
    return NextResponse.json({ error: 'ATTEMPT_NOT_FOUND' }, { status: 404 });
  }

  return NextResponse.json(data);
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ attemptId: string }> }
) {
  const { session, engine } = await resolveCurrentSession();
  if (!session || session.membershipStatus !== 'active') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }
  const { attemptId } = await context.params;
  const body = await request.json().catch(() => ({}));
  const parsed = QuizDraftUpdateSchema.safeParse({ ...body, attemptId });
  if (!parsed.success) {
    return NextResponse.json({ error: 'Bản nháp bài thi không hợp lệ.' }, { status: 400 });
  }

  const updated = await engine.asUser(session, async (tx) => {
    const res = await tx.query<{ deadline_at: string | null; status: string }>(
      `UPDATE public.quiz_attempts
       SET draft_answers = $1::jsonb,
           flagged_questions = $2::text[],
           updated_at = now()
       WHERE id = $3 AND status = 'in_progress'
       RETURNING deadline_at::text, status`,
      [
        JSON.stringify(parsed.data.draftAnswers),
        parsed.data.flaggedQuestions,
        attemptId,
      ]
    );
    return res.rows[0] ?? null;
  });

  return NextResponse.json({
    ok: true,
    remainingSeconds: computeRemainingSeconds(updated?.deadline_at),
  });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ attemptId: string }> }
) {
  const { session, engine } = await resolveCurrentSession();
  if (!session || session.membershipStatus !== 'active') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }
  if (!checkRateLimit(`quiz-submit:${session.userId}`, 30, 60_000)) {
    return NextResponse.json({ error: 'RATE_LIMITED' }, { status: 429 });
  }

  const { attemptId } = await context.params;
  const body = await request.json().catch(() => ({}));
  const parsed = QuizSubmitSchema.safeParse({ ...body, attemptId });
  if (!parsed.success) {
    return NextResponse.json({ error: 'Yêu cầu nộp bài không hợp lệ.' }, { status: 400 });
  }

  const graded = await engine.asUser(session, async (tx) => {
    const res = await tx.query(
      'SELECT * FROM public.submit_quiz_attempt($1, $2::jsonb)',
      [attemptId, parsed.data.answers ? JSON.stringify(parsed.data.answers) : null]
    );
    return res.rows[0];
  });

  return NextResponse.json({ ok: true, attempt: graded });
}
