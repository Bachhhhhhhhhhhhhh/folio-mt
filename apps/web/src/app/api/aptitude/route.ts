import { NextResponse, type NextRequest } from 'next/server';
import { QuizStartSchema } from '@folio/domain';
import { resolveCurrentSession } from '@/lib/server/auth';

export async function GET() {
  const { session, engine } = await resolveCurrentSession();
  if (!session || session.membershipStatus !== 'active') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const data = await engine.asUser(session, async (tx) => {
    const [setsRes, attemptsRes] = await Promise.all([
      tx.query(
        `SELECT id, slug, title, category, description, time_limit_seconds, question_count, difficulty, provenance_label
         FROM public.question_sets
         WHERE published = TRUE
         ORDER BY created_at ASC`
      ),
      tx.query(
        `SELECT qa.id, qa.question_set_id, qs.title, qs.category, qa.mode, qa.status,
                qa.started_at::text, qa.deadline_at::text, qa.submitted_at::text,
                qa.score_correct, qa.score_total, qa.accuracy_pct::text, qa.duration_seconds
         FROM public.quiz_attempts qa
         JOIN public.question_sets qs ON qs.id = qa.question_set_id
         ORDER BY qa.created_at DESC LIMIT 25`
      ),
    ]);

    return {
      questionSets: setsRes.rows,
      attempts: attemptsRes.rows,
    };
  });

  return NextResponse.json(data);
}

export async function POST(request: NextRequest) {
  const { session, engine } = await resolveCurrentSession();
  if (!session || session.membershipStatus !== 'active') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const parsed = QuizStartSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Cấu hình đề thi không hợp lệ.' }, { status: 400 });
  }

  const attempt = await engine.asUser(session, async (tx) => {
    const setRes = await tx.query<{ id: string; time_limit_seconds: number; version: number }>(
      'SELECT id, time_limit_seconds, version FROM public.question_sets WHERE id = $1 AND published = TRUE',
      [parsed.data.questionSetId]
    );
    const qSet = setRes.rows[0];
    if (!qSet) {
      throw new Error('QUESTION_SET_NOT_FOUND');
    }

    const res = await tx.query<{ id: string }>(
      `INSERT INTO public.quiz_attempts (
        owner_id, question_set_id, mode, status, quiz_version, started_at, deadline_at
      ) VALUES (
        $1, $2, $3, 'in_progress', $4, now(),
        CASE WHEN $3 = 'timed' THEN now() + ($5::text || ' seconds')::interval ELSE NULL END
      )
      RETURNING *`,
      [
        session.userId,
        qSet.id,
        parsed.data.mode,
        qSet.version,
        String(qSet.time_limit_seconds),
      ]
    );
    return res.rows[0];
  });

  return NextResponse.json({ ok: true, attempt });
}
