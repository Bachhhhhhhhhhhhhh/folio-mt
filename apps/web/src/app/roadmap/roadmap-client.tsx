'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Circle, Plus, Trash2 } from 'lucide-react';
import { folioQueryKeys } from '@folio/data';
import { Badge, Button, PageHeader, Panel } from '@/components/ui';

interface RoadmapPayload {
  goal: {
    target_program_ids: string[];
    custom_target_label: string | null;
    target_date: string | null;
    daily_minutes: number;
    focus_round: number;
    preferred_tracks: string[];
  } | null;
  tasks: Array<{
    id: string;
    title: string;
    description: string;
    round_number: number;
    skill_tag: string;
    status: 'todo' | 'in_progress' | 'done';
    due_date: string | null;
    estimated_minutes: number;
    linked_route: string | null;
  }>;
  programs: Array<{
    id: string;
    program_name: string;
    company_name: string;
    market: string;
    industry: string;
  }>;
  rounds: Array<{
    roundNumber: 1 | 2 | 3 | 4;
    code: string;
    titleVi: string;
    subtitleVi: string;
    coreSkills: string[];
    progress: {
      completedItems: number;
      totalItems: number;
      percent: number;
    };
  }>;
}

const TRACK_OPTIONS = [
  'Commercial / Sales',
  'Marketing',
  'Supply Chain',
  'Finance',
  'Technology / Data',
  'Human Resources',
];

export function RoadmapClient({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery<RoadmapPayload>({
    queryKey: folioQueryKeys.roadmap(userId),
    queryFn: async () => {
      const res = await fetch('/api/roadmap', { cache: 'no-store' });
      if (!res.ok) throw new Error('LOAD_FAILED');
      return res.json();
    },
  });

  const [selectedPrograms, setSelectedPrograms] = useState<string[]>([]);
  const [customLabel, setCustomLabel] = useState('Chinh phục kỳ MT 2026–2027');
  const [targetDate, setTargetDate] = useState('2027-03-31');
  const [dailyMinutes, setDailyMinutes] = useState(45);
  const [focusRound, setFocusRound] = useState(1);
  const [selectedTracks, setSelectedTracks] = useState<string[]>(['Commercial / Sales']);
  const [goalSavedMsg, setGoalSavedMsg] = useState<string | null>(null);

  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskRound, setNewTaskRound] = useState(1);
  const [newTaskMinutes, setNewTaskMinutes] = useState(30);

  useEffect(() => {
    if (data?.goal) {
      setSelectedPrograms(data.goal.target_program_ids ?? []);
      setCustomLabel(data.goal.custom_target_label ?? 'Chinh phục kỳ MT 2026–2027');
      setTargetDate(data.goal.target_date ?? '2027-03-31');
      setDailyMinutes(data.goal.daily_minutes ?? 45);
      setFocusRound(data.goal.focus_round ?? 1);
      setSelectedTracks(
        data.goal.preferred_tracks?.length ? data.goal.preferred_tracks : ['Commercial / Sales']
      );
    }
  }, [data?.goal]);

  const saveGoalMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/roadmap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_goal',
          targetProgramIds: selectedPrograms,
          customTargetLabel: customLabel,
          targetDate: targetDate || null,
          dailyMinutes,
          focusRound,
          preferredTracks: selectedTracks,
        }),
      });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        throw new Error(err.error ?? 'SAVE_FAILED');
      }
      return res.json();
    },
    onSuccess: () => {
      setGoalSavedMsg('Đã lưu lộ trình & đồng bộ nhiệm vụ thực học.');
      queryClient.invalidateQueries({ queryKey: folioQueryKeys.roadmap(userId) });
      queryClient.invalidateQueries({ queryKey: folioQueryKeys.today(userId) });
      queryClient.invalidateQueries({ queryKey: folioQueryKeys.applications(userId) });
      setTimeout(() => setGoalSavedMsg(null), 4000);
    },
  });

  const taskMutation = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const res = await fetch('/api/roadmap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('TASK_FAILED');
      return res.json();
    },
    onSuccess: () => {
      setNewTaskTitle('');
      queryClient.invalidateQueries({ queryKey: folioQueryKeys.roadmap(userId) });
      queryClient.invalidateQueries({ queryKey: folioQueryKeys.today(userId) });
    },
  });

  const toggleProgram = (id: string) => {
    setSelectedPrograms((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id].slice(0, 8)
    );
  };

  const toggleTrack = (tr: string) => {
    setSelectedTracks((prev) =>
      prev.includes(tr) ? prev.filter((x) => x !== tr) : [...prev, tr]
    );
  };

  if (isLoading || !data) {
    return <div className="h-72 animate-pulse rounded-panel bg-subtle" />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Hành trình 4 giai đoạn"
        title="Lộ trình ôn luyện Management Trainee"
        description="Thiết lập mục tiêu theo tập đoàn và thời lượng thực học mỗi ngày. Lưu ý: khung 4 vòng là mô hình chuẩn hóa để ôn tập; từng doanh nghiệp có thể gộp hoặc thêm bài thi chuyên môn theo kỳ tuyển thực tế."
      />

      {/* Onboarding & Goal Configuration Form */}
      <Panel className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-ink">
            Thiết lập mục tiêu & chương trình trọng tâm
          </h2>
          {goalSavedMsg ? <Badge tone="success">{goalSavedMsg}</Badge> : null}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveGoalMutation.mutate();
          }}
          className="mt-4 space-y-4"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="goal-label" className="block text-xs font-medium text-ink">
                Tên mục tiêu cá nhân
              </label>
              <input
                id="goal-label"
                value={customLabel}
                onChange={(e) => setCustomLabel(e.target.value)}
                className="mt-1 min-h-[42px] w-full rounded-input border border-border bg-surface px-3 text-sm text-ink"
              />
            </div>

            <div>
              <label htmlFor="goal-date" className="block text-xs font-medium text-ink">
                Mốc dự kiến hoàn tất chuẩn bị
              </label>
              <input
                id="goal-date"
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="mt-1 min-h-[42px] w-full rounded-input border border-border bg-surface px-3 text-sm text-ink"
              />
            </div>

            <div>
              <label htmlFor="goal-minutes" className="block text-xs font-medium text-ink">
                Số phút ôn tập mỗi ngày
              </label>
              <select
                id="goal-minutes"
                value={dailyMinutes}
                onChange={(e) => setDailyMinutes(Number(e.target.value))}
                className="mt-1 min-h-[42px] w-full rounded-input border border-border bg-surface px-3 text-sm text-ink"
              >
                <option value={30}>30 phút / ngày</option>
                <option value={45}>45 phút / ngày</option>
                <option value={60}>60 phút / ngày</option>
                <option value={90}>90 phút / ngày</option>
                <option value={120}>120 phút / ngày</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div>
              <span className="block text-xs font-medium text-ink">
                Vòng đang ưu tiên rèn luyện
              </span>
              <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[1, 2, 3, 4].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setFocusRound(r)}
                    className={`min-h-[40px] rounded-input border px-3 text-xs font-medium transition-colors ${
                      focusRound === r
                        ? 'border-primary bg-accent text-ink'
                        : 'border-border bg-surface text-muted hover:bg-subtle'
                    }`}
                  >
                    Vòng {r}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-xs font-medium text-ink">
                Phòng ban (Functional Track) quan tâm
              </span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {TRACK_OPTIONS.map((tr) => {
                  const active = selectedTracks.includes(tr);
                  return (
                    <button
                      key={tr}
                      type="button"
                      onClick={() => toggleTrack(tr)}
                      className={`min-h-[36px] rounded-input border px-2.5 text-xs transition-colors ${
                        active
                          ? 'border-primary bg-accent font-medium text-ink'
                          : 'border-border bg-surface text-muted hover:bg-subtle'
                      }`}
                    >
                      {tr}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-ink">
              Chọn nhanh chương trình mục tiêu (tự động ghim vào mục Theo dõi MT — tối đa 8)
            </span>
            <div className="mt-2 flex max-h-36 flex-wrap gap-1.5 overflow-y-auto rounded-input border border-border bg-subtle/40 p-2.5">
              {data.programs.slice(0, 18).map((prog) => {
                const chosen = selectedPrograms.includes(prog.id);
                return (
                  <button
                    key={prog.id}
                    type="button"
                    onClick={() => toggleProgram(prog.id)}
                    className={`min-h-[34px] rounded-input border px-2.5 py-1 text-left text-xs transition-colors ${
                      chosen
                        ? 'border-primary bg-primary text-primary-fg'
                        : 'border-border bg-surface text-ink hover:bg-subtle'
                    }`}
                  >
                    {prog.company_name} · {prog.program_name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <Button
              type="submit"
              data-testid="save-roadmap-goal"
              disabled={saveGoalMutation.isPending}
            >
              {saveGoalMutation.isPending ? 'Đang lưu...' : 'Lưu lộ trình & khởi tạo kế hoạch'}
            </Button>
          </div>
        </form>
      </Panel>

      {/* Add Custom Task */}
      <Panel className="p-4 sm:p-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (newTaskTitle.trim().length < 2) return;
            taskMutation.mutate({
              action: 'upsert_task',
              task: {
                title: newTaskTitle.trim(),
                roundNumber: newTaskRound,
                estimatedMinutes: newTaskMinutes,
                status: 'todo',
              },
            });
          }}
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
        >
          <div className="flex-1">
            <label htmlFor="new-task-title" className="block text-xs font-medium text-ink">
              Thêm đầu việc thực hành vào lộ trình
            </label>
            <input
              id="new-task-title"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder="Ví dụ: Viết nháp câu trả lời động lực ngành Supply Chain SPVB..."
              className="mt-1 min-h-[42px] w-full rounded-input border border-border bg-surface px-3 text-sm text-ink"
            />
          </div>
          <div className="flex items-end gap-2">
            <div>
              <label htmlFor="new-task-round" className="block text-xs font-medium text-ink">
                Vòng
              </label>
              <select
                id="new-task-round"
                value={newTaskRound}
                onChange={(e) => setNewTaskRound(Number(e.target.value))}
                className="mt-1 min-h-[42px] rounded-input border border-border bg-surface px-3 text-sm text-ink"
              >
                <option value={1}>Vòng 1</option>
                <option value={2}>Vòng 2</option>
                <option value={3}>Vòng 3</option>
                <option value={4}>Vòng 4</option>
              </select>
            </div>
            <div>
              <label htmlFor="new-task-mins" className="block text-xs font-medium text-ink">
                Phút
              </label>
              <select
                id="new-task-mins"
                value={newTaskMinutes}
                onChange={(e) => setNewTaskMinutes(Number(e.target.value))}
                className="mt-1 min-h-[42px] rounded-input border border-border bg-surface px-3 text-sm text-ink"
              >
                <option value={20}>20p</option>
                <option value={30}>30p</option>
                <option value={45}>45p</option>
                <option value={60}>60p</option>
              </select>
            </div>
            <Button type="submit" disabled={taskMutation.isPending}>
              <Plus className="h-4 w-4" />
              <span>Thêm</span>
            </Button>
          </div>
        </form>
      </Panel>

      {/* 4-Round Modules & Task Lists */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {data.rounds.map((r) => {
          const roundTasks = data.tasks.filter((t) => t.round_number === r.roundNumber);
          return (
            <Panel key={r.roundNumber} className="flex flex-col justify-between p-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Badge tone={focusRound === r.roundNumber ? 'primary' : 'neutral'}>
                      {r.code} {focusRound === r.roundNumber ? '· Đang ưu tiên' : ''}
                    </Badge>
                    <h3 className="mt-2 text-base font-semibold text-ink">{r.titleVi}</h3>
                  </div>
                  <span className="text-sm font-semibold text-primary">{r.progress.percent}%</span>
                </div>

                <p className="mt-1 text-xs leading-relaxed text-muted">{r.subtitleVi}</p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {r.coreSkills.map((sk) => (
                    <span
                      key={sk}
                      className="rounded border border-border bg-subtle px-2 py-0.5 text-[11px] text-muted"
                    >
                      {sk}
                    </span>
                  ))}
                </div>

                <ul className="mt-4 divide-y divide-border border-t border-border">
                  {roundTasks.length === 0 ? (
                    <li className="py-3 text-xs text-muted">
                      Chưa có đầu việc riêng cho vòng này. Nhấn &ldquo;Lưu lộ trình&rdquo; để khởi
                      tạo bộ nhiệm vụ gợi ý hoặc thêm thủ công ở trên.
                    </li>
                  ) : (
                    roundTasks.map((task) => {
                      const done = task.status === 'done';
                      return (
                        <li key={task.id} className="flex items-center justify-between gap-2 py-2.5">
                          <button
                            type="button"
                            onClick={() =>
                              taskMutation.mutate({
                                action: 'upsert_task',
                                task: {
                                  id: task.id,
                                  title: task.title,
                                  roundNumber: task.round_number,
                                  skillTag: task.skill_tag,
                                  estimatedMinutes: task.estimated_minutes,
                                  linkedRoute: task.linked_route,
                                  status: done ? 'todo' : 'done',
                                },
                              })
                            }
                            className="flex min-h-[38px] min-w-0 flex-1 items-center gap-2.5 text-left"
                          >
                            {done ? (
                              <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
                            ) : (
                              <Circle className="h-4 w-4 shrink-0 text-muted" />
                            )}
                            <span
                              className={`text-xs sm:text-sm ${
                                done ? 'line-through text-muted' : 'text-ink'
                              }`}
                            >
                              {task.title}
                            </span>
                          </button>

                          <div className="flex shrink-0 items-center gap-1">
                            {task.linked_route ? (
                              <Link
                                href={task.linked_route}
                                className="rounded border border-border px-2 py-1 text-[11px] font-medium text-ink hover:bg-subtle"
                              >
                                Thực hành
                              </Link>
                            ) : null}
                            <button
                              type="button"
                              aria-label="Xóa công việc"
                              onClick={() =>
                                taskMutation.mutate({ action: 'delete_task', taskId: task.id })
                              }
                              className="inline-flex h-8 w-8 items-center justify-center rounded text-muted hover:bg-danger-subtle hover:text-danger"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </li>
                      );
                    })
                  )}
                </ul>
              </div>
            </Panel>
          );
        })}
      </div>
    </div>
  );
}
