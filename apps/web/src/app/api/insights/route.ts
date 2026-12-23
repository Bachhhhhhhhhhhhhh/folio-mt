import { NextResponse } from 'next/server';
import {
  computeFourRoundProgress,
  FOUR_ROUNDS,
  summarizeSkillAccuracy,
  type GradedQuestionItem,
} from '@folio/domain';
import { resolveCurrentSession } from '@/lib/server/auth';

export async function GET() {
  const { session, engine } = await resolveCurrentSession();
  if (!session || session.membershipStatus !== 'active') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const data = await engine.asUser(session, async (tx) => {
    const [tasksRes, readingRes, quizRes, caseRes, starRes, sessionsByRoundRes, recentSessionsRes] =
      await Promise.all([
        tx.query<{ round_number: number; status: 'todo' | 'in_progress' | 'done' }>(
          'SELECT round_number, status FROM public.tasks'
        ),
        tx.query<{ round_number: number; percent_complete: string }>(
          `SELECT d.round_number, rp.percent_complete::text
           FROM public.reading_progress rp
           JOIN public.documents d ON d.id = rp.document_id`
        ),
        tx.query<{
          id: string;
          accuracy_pct: string | null;
          duration_seconds: number | null;
          graded_snapshot: { items?: GradedQuestionItem[] } | null;
          submitted_at: string | null;
        }>(
          `SELECT id, accuracy_pct::text, duration_seconds, graded_snapshot, submitted_at::text
           FROM public.quiz_attempts WHERE status = 'submitted'
           ORDER BY submitted_at ASC`
        ),
        tx.query<{ count: string }>(
          "SELECT count(*)::text AS count FROM public.case_attempts WHERE status = 'submitted'"
        ),
        tx.query<{ count: string }>('SELECT count(*)::text AS count FROM public.star_stories'),
        tx.query<{ round_number: number; total_seconds: string; sessions_count: string }>(
          `SELECT round_number, COALESCE(SUM(duration_seconds), 0)::text AS total_seconds, COUNT(*)::text AS sessions_count
           FROM public.study_sessions
           GROUP BY round_number
           ORDER BY round_number ASC`
        ),
        tx.query<{ day: string; minutes: string }>(
          `SELECT to_char(started_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD') AS day,
                  COALESCE(ROUND(SUM(duration_seconds) / 60.0), 0)::text AS minutes
           FROM public.study_sessions
           WHERE started_at >= now() - interval '14 days'
           GROUP BY 1`
        ),
      ]);

    const docsByRound: Record<number, number> = {};
    for (const r of readingRes.rows) {
      if (Number(r.percent_complete) >= 50) {
        docsByRound[r.round_number] = (docsByRound[r.round_number] ?? 0) + 1;
      }
    }

    const roundProgress = computeFourRoundProgress({
      tasks: tasksRes.rows,
      documentsReadCountByRound: docsByRound,
      submittedQuizzesCount: quizRes.rows.length,
      submittedCasesCount: Number(caseRes.rows[0]?.count ?? '0'),
      starStoriesCount: Number(starRes.rows[0]?.count ?? '0'),
    });

    const allGradedItems: GradedQuestionItem[] = [];
    for (const q of quizRes.rows) {
      if (Array.isArray(q.graded_snapshot?.items)) {
        allGradedItems.push(...q.graded_snapshot!.items);
      }
    }

    const skillAccuracy = summarizeSkillAccuracy(allGradedItems);
    const totalStudyMinutes = sessionsByRoundRes.rows.reduce(
      (acc, r) => acc + Math.round(Number(r.total_seconds) / 60),
      0
    );

    const hasRealActivity =
      quizRes.rows.length > 0 ||
      Number(caseRes.rows[0]?.count ?? '0') > 0 ||
      Number(starRes.rows[0]?.count ?? '0') > 0 ||
      readingRes.rows.length > 0 ||
      totalStudyMinutes > 0;

    // Build 14-day daily activity timeline (study minutes + submitted quizzes)
    const minutesByDay = new Map<string, number>();
    for (const row of recentSessionsRes.rows) {
      minutesByDay.set(row.day, Number(row.minutes ?? '0'));
    }
    const quizzesByDay = new Map<string, number>();
    for (const q of quizRes.rows) {
      if (!q.submitted_at) continue;
      const dayKey = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Ho_Chi_Minh',
      }).format(new Date(q.submitted_at));
      quizzesByDay.set(dayKey, (quizzesByDay.get(dayKey) ?? 0) + 1);
    }

    const dailyActivity: Array<{ day: string; label: string; minutes: number; quizzes: number }> = [];
    const nowMs = Date.now();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(nowMs - i * 86_400_000);
      const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(d);
      const label = new Intl.DateTimeFormat('vi-VN', {
        timeZone: 'Asia/Ho_Chi_Minh',
        day: '2-digit',
        month: '2-digit',
      }).format(d);
      dailyActivity.push({
        day: dayKey,
        label,
        minutes: minutesByDay.get(dayKey) ?? 0,
        quizzes: quizzesByDay.get(dayKey) ?? 0,
      });
    }

    return {
      hasRealActivity,
      totalStudyMinutes,
      submittedQuizzesCount: quizRes.rows.length,
      submittedCasesCount: Number(caseRes.rows[0]?.count ?? '0'),
      starStoriesCount: Number(starRes.rows[0]?.count ?? '0'),
      documentsStartedCount: readingRes.rows.length,
      rounds: FOUR_ROUNDS.map((def, idx) => ({
        ...def,
        progress: roundProgress[idx]!,
        studyMinutes: Math.round(
          Number(
            sessionsByRoundRes.rows.find((s) => s.round_number === def.roundNumber)
              ?.total_seconds ?? '0'
          ) / 60
        ),
      })),
      skillAccuracy,
      quizHistory: quizRes.rows.map((q, idx) => ({
        attemptOrder: idx + 1,
        accuracyPct: Number(q.accuracy_pct ?? '0'),
        durationSeconds: q.duration_seconds ?? 0,
        submittedAt: q.submitted_at,
      })),
      dailyActivity,
    };
  });

  return NextResponse.json(data);
}
