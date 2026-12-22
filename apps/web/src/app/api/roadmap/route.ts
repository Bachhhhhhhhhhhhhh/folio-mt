import { NextResponse, type NextRequest } from 'next/server';
import {
  computeFourRoundProgress,
  FOUR_ROUNDS,
  OnboardingGoalSchema,
  TaskUpsertSchema,
} from '@folio/domain';
import { resolveCurrentSession } from '@/lib/server/auth';

export async function GET() {
  const { session, engine } = await resolveCurrentSession();
  if (!session || session.membershipStatus !== 'active') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const payload = await engine.asUser(session, async (tx) => {
    const [goalRes, tasksRes, programsRes, readingRes, quizRes, caseRes, starRes] =
      await Promise.all([
        tx.query(
          `SELECT id, target_program_ids, custom_target_label, target_date::text, daily_minutes, focus_round, preferred_tracks
           FROM public.user_goals LIMIT 1`
        ),
        tx.query<{
          id: string;
          title: string;
          description: string;
          round_number: number;
          skill_tag: string;
          status: 'todo' | 'in_progress' | 'done';
          due_date: string | null;
          estimated_minutes: number;
          linked_route: string | null;
        }>(
          `SELECT id, title, description, round_number, skill_tag, status, due_date::text, estimated_minutes, linked_route
           FROM public.tasks ORDER BY round_number ASC, created_at ASC`
        ),
        tx.query(
          `SELECT p.id, p.program_name, p.market, p.industry, c.name AS company_name, p.rounds_summary
           FROM public.programs p
           JOIN public.companies c ON c.id = p.company_id
           ORDER BY c.name ASC LIMIT 40`
        ),
        tx.query<{ round_number: number; percent_complete: string }>(
          `SELECT d.round_number, rp.percent_complete::text
           FROM public.reading_progress rp
           JOIN public.documents d ON d.id = rp.document_id`
        ),
        tx.query<{ count: string }>(
          "SELECT count(*)::text AS count FROM public.quiz_attempts WHERE status = 'submitted'"
        ),
        tx.query<{ count: string }>(
          "SELECT count(*)::text AS count FROM public.case_attempts WHERE status = 'submitted'"
        ),
        tx.query<{ count: string }>('SELECT count(*)::text AS count FROM public.star_stories'),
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
      submittedQuizzesCount: Number(quizRes.rows[0]?.count ?? '0'),
      submittedCasesCount: Number(caseRes.rows[0]?.count ?? '0'),
      starStoriesCount: Number(starRes.rows[0]?.count ?? '0'),
    });

    return {
      goal: goalRes.rows[0] ?? null,
      tasks: tasksRes.rows,
      programs: programsRes.rows,
      rounds: FOUR_ROUNDS.map((def, idx) => ({
        ...def,
        progress: roundProgress[idx]!,
      })),
    };
  });

  return NextResponse.json(payload);
}

export async function POST(request: NextRequest) {
  const { session, engine } = await resolveCurrentSession();
  if (!session || session.membershipStatus !== 'active') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));

  // Action 1: Save or update Onboarding / 4-Round Goal
  if (body?.action === 'save_goal' || body?.dailyMinutes !== undefined) {
    const parsed = OnboardingGoalSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Thông tin lộ trình không hợp lệ.' },
        { status: 400 }
      );
    }

    const result = await engine.asUser(session, async (tx) => {
      const upserted = await tx.query(
        `INSERT INTO public.user_goals (
          owner_id, target_program_ids, custom_target_label, target_date, daily_minutes, focus_round, preferred_tracks
        ) VALUES ($1, $2::uuid[], $3, $4, $5, $6, $7::text[])
        ON CONFLICT (owner_id) DO UPDATE SET
          target_program_ids = EXCLUDED.target_program_ids,
          custom_target_label = EXCLUDED.custom_target_label,
          target_date = EXCLUDED.target_date,
          daily_minutes = EXCLUDED.daily_minutes,
          focus_round = EXCLUDED.focus_round,
          preferred_tracks = EXCLUDED.preferred_tracks,
          updated_at = now()
        RETURNING *`,
        [
          session.userId,
          parsed.data.targetProgramIds,
          parsed.data.customTargetLabel ?? null,
          parsed.data.targetDate || null,
          parsed.data.dailyMinutes,
          parsed.data.focusRound,
          parsed.data.preferredTracks,
        ]
      );

      await tx.query('UPDATE public.profiles SET onboarding_completed = TRUE WHERE id = $1', [
        session.userId,
      ]);

      // Auto-seed starter actionable tasks across the 4 rounds ONLY when the user has 0 tasks
      const countRes = await tx.query<{ count: string }>(
        'SELECT count(*)::text AS count FROM public.tasks'
      );
      if (Number(countRes.rows[0]?.count ?? '0') === 0) {
        const starterTasks: Array<[string, number, string, number, string]> = [
          [
            'Rà soát checklist CV 1 trang & định lượng 3 dự án chủ lực',
            1,
            'cv-screening',
            30,
            '/interview?tab=cv',
          ],
          [
            'Đọc Cẩm nang 4 Vòng Tuyển dụng Management Trainee',
            1,
            'mt-overview',
            20,
            '/library/10000000-0000-4000-8000-000000000001',
          ],
          [
            'Làm 1 đề Numerical Reasoning bấm giờ (FMCG Revenue & Margin)',
            2,
            'numerical',
            25,
            '/aptitude',
          ],
          [
            'Luyện 1 đề Verbal Reasoning (True / False / Cannot Say)',
            2,
            'verbal',
            20,
            '/aptitude',
          ],
          [
            'Soạn thảo 2 câu chuyện STAR có chỉ số tác động cụ thể',
            3,
            'star-bank',
            35,
            '/interview',
          ],
          [
            'Giải & tự chấm Rubric 1 Business Case trong Case Lab',
            4,
            'case-mece',
            40,
            '/cases',
          ],
        ];

        for (const [title, roundNum, tag, mins, route] of starterTasks) {
          await tx.query(
            `INSERT INTO public.tasks (owner_id, title, round_number, skill_tag, estimated_minutes, linked_route)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [session.userId, title, roundNum, tag, mins, route]
          );
        }
      }

      // Pin selected target programs into user_applications if not yet tracked
      for (const progId of parsed.data.targetProgramIds) {
        await tx.query(
          `INSERT INTO public.user_applications (owner_id, program_id, status, priority)
           VALUES ($1, $2, 'preparing', 'high')
           ON CONFLICT (owner_id, program_id) DO NOTHING`,
          [session.userId, progId]
        );
      }

      return upserted.rows[0];
    });

    return NextResponse.json({ ok: true, goal: result });
  }

  // Action 2: Create or update a Roadmap/Planner Task
  if (body?.action === 'upsert_task') {
    const parsed = TaskUpsertSchema.safeParse(body.task ?? body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Dữ liệu công việc không hợp lệ.' },
        { status: 400 }
      );
    }
    const task = parsed.data;
    const saved = await engine.asUser(session, async (tx) => {
      if (task.id) {
        const res = await tx.query(
          `UPDATE public.tasks
           SET title = $1, description = $2, round_number = $3, skill_tag = $4,
               status = $5, due_date = $6, estimated_minutes = $7, linked_route = $8,
               completed_at = CASE WHEN $5 = 'done' THEN COALESCE(completed_at, now()) ELSE NULL END,
               updated_at = now()
           WHERE id = $9
           RETURNING *`,
          [
            task.title,
            task.description,
            task.roundNumber,
            task.skillTag,
            task.status,
            task.dueDate || null,
            task.estimatedMinutes,
            task.linkedRoute || null,
            task.id,
          ]
        );
        return res.rows[0];
      }
      const res = await tx.query(
        `INSERT INTO public.tasks (
          owner_id, title, description, round_number, skill_tag, status, due_date, estimated_minutes, linked_route
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING *`,
        [
          session.userId,
          task.title,
          task.description,
          task.roundNumber,
          task.skillTag,
          task.status,
          task.dueDate || null,
          task.estimatedMinutes,
          task.linkedRoute || null,
        ]
      );
      return res.rows[0];
    });
    return NextResponse.json({ ok: true, task: saved });
  }

  if (body?.action === 'delete_task' && typeof body?.taskId === 'string') {
    await engine.asUser(session, (tx) =>
      tx.query('DELETE FROM public.tasks WHERE id = $1', [body.taskId])
    );
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'UNSUPPORTED_ACTION' }, { status: 400 });
}
