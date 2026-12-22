'use client';

import React from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, CheckCircle2, Circle, Clock } from 'lucide-react';
import { folioQueryKeys } from '@folio/data';
import { formatDateVi } from '@folio/domain';
import { Badge, EmptyState, PageHeader, Panel, VerificationBadge } from '@/components/ui';

interface TodayPayload {
  goal: {
    custom_target_label: string | null;
    target_date: string | null;
    daily_minutes: number;
    focus_round: number;
  } | null;
  primaryAction: {
    label: string;
    title: string;
    subtitle: string;
    href: string;
    kind: string;
  };
  rounds: Array<{
    roundNumber: 1 | 2 | 3 | 4;
    code: string;
    titleVi: string;
    subtitleVi: string;
    progress: {
      completedItems: number;
      totalItems: number;
      percent: number;
      status: string;
    };
  }>;
  todayTasks: Array<{
    id: string;
    title: string;
    round_number: number;
    skill_tag: string;
    status: 'todo' | 'in_progress' | 'done';
    due_date: string | null;
    estimated_minutes: number;
    linked_route: string | null;
  }>;
  completedTasksCount: number;
  studySummary: {
    todayMinutes: number;
    weekMinutes: number;
    recordedSessionsCount: number;
    dueFlashcardsCount: number;
  };
  trackedDeadlines: Array<{
    id: string;
    status: string;
    priority: string;
    personal_deadline: string | null;
    program_name: string;
    company_name: string;
    official_deadline_text: string | null;
    verification_status: string;
  }>;
}

export function TodayClient({
  userId,
  displayName,
}: {
  userId: string;
  displayName: string;
}) {
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useQuery<TodayPayload>({
    queryKey: folioQueryKeys.today(userId),
    queryFn: async () => {
      const res = await fetch('/api/today', { cache: 'no-store' });
      if (!res.ok) throw new Error('FAILED_TO_LOAD_TODAY');
      return res.json();
    },
  });

  const toggleTask = useMutation({
    mutationFn: async (task: TodayPayload['todayTasks'][number]) => {
      const res = await fetch('/api/roadmap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'upsert_task',
          task: {
            id: task.id,
            title: task.title,
            roundNumber: task.round_number,
            skillTag: task.skill_tag,
            status: 'done',
            dueDate: task.due_date,
            estimatedMinutes: task.estimated_minutes,
            linkedRoute: task.linked_route,
          },
        }),
      });
      if (!res.ok) throw new Error('TASK_UPDATE_FAILED');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: folioQueryKeys.today(userId) });
      queryClient.invalidateQueries({ queryKey: folioQueryKeys.roadmap(userId) });
    },
  });

  const firstName = displayName.split('(')[0]?.trim() || displayName;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-16 animate-pulse rounded-panel bg-subtle" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="h-64 animate-pulse rounded-panel bg-subtle lg:col-span-7" />
          <div className="h-64 animate-pulse rounded-panel bg-subtle lg:col-span-5" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <EmptyState
        title="Không thể tải dữ liệu trang Hôm nay"
        description="Vui lòng kiểm tra kết nối và tải lại trang."
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Không gian cá nhân"
        title={`Chào ${firstName}`}
        description={
          data.goal
            ? `Mục tiêu: ${data.goal.custom_target_label || 'Kỳ tuyển Management Trainee 2026–2027'} · Quỹ học ${data.goal.daily_minutes} phút/ngày · Ưu tiên Vòng ${data.goal.focus_round}.`
            : 'Chưa thiết lập lộ trình cá nhân. Hãy chọn chương trình mục tiêu và quỹ thời gian mỗi ngày.'
        }
        actions={
          <Link
            href="/roadmap"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-input border border-border bg-surface px-3.5 text-xs font-medium text-ink hover:bg-subtle"
          >
            <span>Điều chỉnh lộ trình</span>
          </Link>
        }
      />

      {/* Primary 2-Zone Editorial Grid (Left: Next Action + 4-Round Stepper + Tasks | Right: Study Ledger + Deadlines) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column (7 cols) */}
        <div className="space-y-6 lg:col-span-7">
          {/* Single Primary Next-Action CTA */}
          <Panel className="p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <Badge tone="primary">Bước tiếp theo được đề xuất</Badge>
              {data.studySummary.dueFlashcardsCount > 0 ? (
                <Link href="/notes?tab=srs" className="text-xs font-medium text-primary hover:underline">
                  {data.studySummary.dueFlashcardsCount} thẻ SRS đến hạn ôn
                </Link>
              ) : null}
            </div>
            <h2 className="mt-3 text-lg font-semibold leading-snug text-ink sm:text-xl">
              {data.primaryAction.title}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">
              {data.primaryAction.subtitle}
            </p>
            <div className="mt-5">
              <Link
                href={data.primaryAction.href}
                data-testid="today-primary-cta"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-input bg-primary px-4 py-2 text-sm font-medium text-primary-fg transition-colors hover:bg-primary-hover"
              >
                <span>{data.primaryAction.label}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </Panel>

          {/* Compact 4-Round Application Stepper */}
          <Panel className="p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-ink">Tiến độ theo 4 vòng ứng tuyển</h2>
              <Link href="/roadmap" className="shrink-0 whitespace-nowrap text-xs font-medium text-muted hover:text-ink">
                Chi tiết 4 vòng →
              </Link>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {data.rounds.map((r) => (
                <div
                  key={r.roundNumber}
                  className="rounded-input border border-border bg-subtle/40 p-3.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-ink">{r.code}</span>
                    <span className="text-muted">
                      {r.progress.completedItems}/{r.progress.totalItems} mục
                    </span>
                  </div>
                  <p className="mt-1 truncate text-xs font-medium text-ink">
                    {r.titleVi.replace(/^Vòng \d — /, '')}
                  </p>
                  <div
                    role="progressbar"
                    aria-valuenow={r.progress.percent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={r.titleVi}
                    className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-border"
                  >
                    <div
                      className="h-full bg-primary transition-all duration-200"
                      style={{ width: `${r.progress.percent}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </Panel>

          {/* Today's Tasks */}
          <Panel className="p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-ink">Kế hoạch ưu tiên</h2>
              <Link href="/planner" className="shrink-0 whitespace-nowrap text-xs font-medium text-muted hover:text-ink">
                Mở Planner →
              </Link>
            </div>

            {data.todayTasks.length === 0 ? (
              <div className="mt-4">
                <EmptyState
                  title={
                    data.completedTasksCount > 0
                      ? `Đã hoàn thành toàn bộ ${data.completedTasksCount} công việc đã lên lịch`
                      : 'Chưa có công việc nào trong danh sách'
                  }
                  description="Bạn có thể tạo kế hoạch tự động trong trang Lộ trình 4 vòng hoặc thêm việc riêng trong Planner."
                  action={
                    <Link
                      href="/roadmap"
                      className="inline-flex min-h-[38px] items-center rounded-input border border-border bg-surface px-3 text-xs font-medium text-ink hover:bg-subtle"
                    >
                      Thiết lập nhiệm vụ lộ trình
                    </Link>
                  }
                />
              </div>
            ) : (
              <ul className="mt-3 divide-y divide-border">
                {data.todayTasks.map((task) => (
                  <li key={task.id} className="flex items-start justify-between gap-3 py-3">
                    <div className="flex min-w-0 items-start gap-2.5">
                      <button
                        type="button"
                        onClick={() => toggleTask.mutate(task)}
                        disabled={toggleTask.isPending}
                        aria-label={`Đánh dấu hoàn thành: ${task.title}`}
                        className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-muted hover:text-primary"
                      >
                        <Circle className="h-4 w-4" />
                      </button>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-ink">{task.title}</p>
                        <p className="mt-0.5 text-xs text-muted">
                          Vòng {task.round_number} · {task.estimated_minutes} phút
                          {task.due_date ? ` · Hạn ${formatDateVi(task.due_date)}` : ''}
                        </p>
                      </div>
                    </div>
                    {task.linked_route ? (
                      <Link
                        href={task.linked_route}
                        className="inline-flex min-h-[34px] shrink-0 items-center rounded-input border border-border px-2.5 text-xs font-medium text-ink hover:bg-subtle"
                      >
                        Mở
                      </Link>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        {/* Right Column (5 cols): Honest Study Time Ledger & Upcoming Deadlines */}
        <div className="space-y-6 lg:col-span-5">
          <Panel className="p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-ink">Thời gian thực học</h2>
              <Clock className="h-4 w-4 text-muted" />
            </div>

            {data.studySummary.recordedSessionsCount === 0 ? (
              <p className="mt-3 text-xs leading-relaxed text-muted">
                Chưa có phiên học nào được ghi nhận. Folio MT chỉ thống kê thời lượng thật từ bài
                luyện Aptitude, Case Lab, ôn thẻ SRS và đồng hồ Focus Timer (không tạo điểm streak
                giả).
              </p>
            ) : (
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-input border border-border bg-subtle/50 p-3">
                  <p className="text-xs text-muted">Hôm nay</p>
                  <p className="mt-1 text-xl font-semibold text-ink">
                    {data.studySummary.todayMinutes} phút
                  </p>
                </div>
                <div className="rounded-input border border-border bg-subtle/50 p-3">
                  <p className="text-xs text-muted">7 ngày gần nhất</p>
                  <p className="mt-1 text-xl font-semibold text-ink">
                    {data.studySummary.weekMinutes} phút
                  </p>
                </div>
              </div>
            )}

            <div className="mt-4 border-t border-border pt-3">
              <Link
                href="/planner"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Bấm giờ phiên tập trung (Focus Timer)</span>
              </Link>
            </div>
          </Panel>

          <Panel className="p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-ink">Chương trình MT đang theo dõi</h2>
              <Link href="/applications" className="shrink-0 whitespace-nowrap text-xs font-medium text-muted hover:text-ink">
                30 chương trình →
              </Link>
            </div>

            {data.trackedDeadlines.length === 0 ? (
              <p className="mt-3 text-xs leading-relaxed text-muted">
                Bạn chưa ghim chương trình MT nào vào danh sách theo dõi cá nhân. Mở mục{' '}
                <Link href="/applications" className="font-medium text-primary underline">
                  Theo dõi MT
                </Link>{' '}
                để chọn từ danh mục 22 tập đoàn đã đối chiếu nguồn.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-border">
                {data.trackedDeadlines.map((item) => (
                  <li key={item.id} className="space-y-1.5 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-ink">
                          {item.company_name} — {item.program_name}
                        </p>
                        <p className="text-xs text-muted">
                          Trạng thái cá nhân: <span className="font-medium text-ink">{item.status}</span>
                          {item.personal_deadline
                            ? ` · Mốc riêng: ${formatDateVi(item.personal_deadline)}`
                            : item.official_deadline_text
                              ? ` · Nguồn ghi: ${item.official_deadline_text}`
                              : ''}
                        </p>
                      </div>
                    </div>
                    <VerificationBadge status={item.verification_status} />
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
