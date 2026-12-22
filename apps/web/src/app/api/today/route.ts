import { NextResponse } from 'next/server';
import { computeFourRoundProgress, FOUR_ROUNDS } from '@folio/domain';
import { resolveCurrentSession } from '@/lib/server/auth';

export async function GET() {
  const { session, engine } = await resolveCurrentSession();
  if (!session) {
    return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
  }
  if (session.membershipStatus !== 'active') {
    return NextResponse.json({ error: 'INVITE_REQUIRED', membershipStatus: session.membershipStatus }, { status: 403 });
  }

  const data = await engine.asUser(session, async (tx) => {
    const [
      goalRes,
      tasksRes,
      readingRes,
      quizRes,
      caseRes,
      starRes,
      sessionsRes,
      deadlinesRes,
      flashDueRes,
    ] = await Promise.all([
      tx.query<{
        id: string;
        custom_target_label: string | null;
        target_date: string | null;
        daily_minutes: number;
        focus_round: number;
        preferred_tracks: string[];
      }>('SELECT id, custom_target_label, target_date, daily_minutes, focus_round, preferred_tracks FROM public.user_goals LIMIT 1'),
      tx.query<{
        id: string;
        title: string;
        round_number: number;
        skill_tag: string;
        status: 'todo' | 'in_progress' | 'done';
        due_date: string | null;
        estimated_minutes: number;
        linked_route: string | null;
      }>('SELECT id, title, round_number, skill_tag, status, due_date::text, estimated_minutes, linked_route FROM public.tasks ORDER BY CASE status WHEN \'in_progress\' THEN 0 WHEN \'todo\' THEN 1 ELSE 2 END, due_date ASC NULLS LAST, created_at ASC'),
      tx.query<{
        document_id: string;
        title: string;
        round_number: number;
        current_page: number;
        total_pages: number;
        percent_complete: string;
        last_read_at: string;
      }>(
        `SELECT rp.document_id, d.title, d.round_number, rp.current_page, rp.total_pages, rp.percent_complete::text, rp.last_read_at::text
         FROM public.reading_progress rp
         JOIN public.documents d ON d.id = rp.document_id
         ORDER BY rp.last_read_at DESC`
      ),
      tx.query<{
        id: string;
        status: 'in_progress' | 'submitted';
        mode: string;
        accuracy_pct: string | null;
        title: string;
        updated_at: string;
      }>(
        `SELECT qa.id, qa.status, qa.mode, qa.accuracy_pct::text, qs.title, qa.updated_at::text
         FROM public.quiz_attempts qa
         JOIN public.question_sets qs ON qs.id = qa.question_set_id
         ORDER BY qa.updated_at DESC`
      ),
      tx.query<{
        id: string;
        case_id: string;
        status: 'draft' | 'submitted';
        title: string;
        updated_at: string;
      }>(
        `SELECT ca.id, ca.case_id, ca.status, c.title, ca.updated_at::text
         FROM public.case_attempts ca
         JOIN public.cases c ON c.id = ca.case_id
         ORDER BY ca.updated_at DESC`
      ),
      tx.query<{ count: string }>('SELECT count(*)::text AS count FROM public.star_stories'),
      tx.query<{
        today_seconds: string;
        week_seconds: string;
        session_count: string;
      }>(
        `SELECT
           COALESCE(SUM(CASE WHEN started_at >= date_trunc('day', now()) THEN duration_seconds ELSE 0 END), 0)::text AS today_seconds,
           COALESCE(SUM(CASE WHEN started_at >= now() - interval '7 days' THEN duration_seconds ELSE 0 END), 0)::text AS week_seconds,
           COUNT(*)::text AS session_count
         FROM public.study_sessions`
      ),
      tx.query<{
        id: string;
        status: string;
        priority: string;
        personal_deadline: string | null;
        program_name: string;
        company_name: string;
        official_deadline_text: string | null;
        verification_status: string;
      }>(
        `SELECT ua.id, ua.status, ua.priority, ua.personal_deadline::text,
                p.program_name, c.name AS company_name,
                p.original_deadline_text AS official_deadline_text,
                p.verification_status
         FROM public.user_applications ua
         JOIN public.programs p ON p.id = ua.program_id
         JOIN public.companies c ON c.id = p.company_id
         WHERE ua.status NOT IN ('rejected', 'withdrawn')
         ORDER BY ua.personal_deadline ASC NULLS LAST, ua.updated_at DESC
         LIMIT 6`
      ),
      tx.query<{ count: string }>(
        'SELECT count(*)::text AS count FROM public.flashcards WHERE due_at <= now()'
      ),
    ]);

    const docsReadByRound: Record<number, number> = {};
    for (const r of readingRes.rows) {
      if (Number(r.percent_complete) >= 50) {
        docsReadByRound[r.round_number] = (docsReadByRound[r.round_number] ?? 0) + 1;
      }
    }

    const submittedQuizzesCount = quizRes.rows.filter((q) => q.status === 'submitted').length;
    const submittedCasesCount = caseRes.rows.filter((c) => c.status === 'submitted').length;
    const starStoriesCount = Number(starRes.rows[0]?.count ?? '0');

    const roundProgress = computeFourRoundProgress({
      tasks: tasksRes.rows,
      documentsReadCountByRound: docsReadByRound,
      submittedQuizzesCount,
      submittedCasesCount,
      starStoriesCount,
    });

    // Determine single authentic "Continue Studying" primary CTA from real user state
    const activeQuiz = quizRes.rows.find((q) => q.status === 'in_progress');
    const inProgressReading = readingRes.rows.find((r) => Number(r.percent_complete) < 100);
    const draftCase = caseRes.rows.find((c) => c.status === 'draft');
    const nextOpenTask = tasksRes.rows.find((t) => t.status !== 'done');
    const goal = goalRes.rows[0] ?? null;

    let primaryAction: {
      label: string;
      title: string;
      subtitle: string;
      href: string;
      kind: string;
    };

    if (!session.onboardingCompleted && !goal) {
      primaryAction = {
        label: 'Thiết lập mục tiêu MT',
        title: 'Khởi tạo lộ trình 4 vòng theo chương trình MT mục tiêu',
        subtitle: 'Chọn tập đoàn ứng tuyển, quỹ thời gian mỗi ngày và vòng ưu tiên để tạo kế hoạch thực tế.',
        href: '/roadmap?onboarding=1',
        kind: 'onboarding',
      };
    } else if (activeQuiz) {
      primaryAction = {
        label: 'Tiếp tục bài thi đang dở',
        title: activeQuiz.title,
        subtitle: `Chế độ ${activeQuiz.mode === 'timed' ? 'Bấm giờ (Timed)' : 'Luyện tập'} — câu trả lời nháp đã được lưu.`,
        href: `/aptitude/${activeQuiz.id}`,
        kind: 'quiz',
      };
    } else if (inProgressReading) {
      primaryAction = {
        label: 'Đọc tiếp tài liệu',
        title: inProgressReading.title,
        subtitle: `Đang dừng ở trang ${inProgressReading.current_page}/${inProgressReading.total_pages} (${Math.round(Number(inProgressReading.percent_complete))}%)`,
        href: `/library/${inProgressReading.document_id}`,
        kind: 'reading',
      };
    } else if (draftCase) {
      primaryAction = {
        label: 'Hoàn thiện bản nháp Case',
        title: draftCase.title,
        subtitle: 'Tiếp tục phân tích Issue Tree, tính toán số liệu và tự chấm theo Rubric 5 tiêu chí.',
        href: `/cases/${draftCase.case_id}`,
        kind: 'case',
      };
    } else if (nextOpenTask) {
      primaryAction = {
        label: 'Thực hiện nhiệm vụ tiếp theo',
        title: nextOpenTask.title,
        subtitle: `Vòng ${nextOpenTask.round_number} · Dự kiến ${nextOpenTask.estimated_minutes} phút`,
        href: nextOpenTask.linked_route || '/roadmap',
        kind: 'task',
      };
    } else {
      primaryAction = {
        label: 'Bắt đầu học liệu nền tảng',
        title: 'Cẩm nang Cấu trúc 4 Vòng Tuyển dụng Management Trainee',
        subtitle: 'Đọc bức tranh tổng thể quy trình sàng lọc FMCG, Ngân hàng và Công nghệ.',
        href: '/library/10000000-0000-4000-8000-000000000001',
        kind: 'starter',
      };
    }

    const statsRow = sessionsRes.rows[0];
    return {
      goal,
      primaryAction,
      rounds: FOUR_ROUNDS.map((def, idx) => ({
        ...def,
        progress: roundProgress[idx]!,
      })),
      todayTasks: tasksRes.rows.filter((t) => t.status !== 'done').slice(0, 5),
      completedTasksCount: tasksRes.rows.filter((t) => t.status === 'done').length,
      studySummary: {
        todayMinutes: Math.round(Number(statsRow?.today_seconds ?? '0') / 60),
        weekMinutes: Math.round(Number(statsRow?.week_seconds ?? '0') / 60),
        recordedSessionsCount: Number(statsRow?.session_count ?? '0'),
        dueFlashcardsCount: Number(flashDueRes.rows[0]?.count ?? '0'),
      },
      trackedDeadlines: deadlinesRes.rows,
    };
  });

  return NextResponse.json(data);
}
