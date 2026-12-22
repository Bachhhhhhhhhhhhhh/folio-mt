'use client';

import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Circle, Pause, Play, Plus, RotateCcw } from 'lucide-react';
import { folioQueryKeys } from '@folio/data';
import { formatDateVi } from '@folio/domain';
import { Badge, Button, EmptyState, PageHeader, Panel } from '@/components/ui';

interface PlannerPayload {
  tasks: Array<{
    id: string;
    title: string;
    description: string;
    round_number: number;
    skill_tag: string;
    status: 'todo' | 'in_progress' | 'done';
    due_date: string | null;
    estimated_minutes: number;
  }>;
  studySessions: Array<{
    id: string;
    round_number: number;
    activity_type: string;
    duration_seconds: number;
    note: string | null;
    started_at: string;
  }>;
  applicationMilestones: Array<{
    id: string;
    status: string;
    personal_deadline: string;
    program_name: string;
    company_name: string;
  }>;
}

export function PlannerClient({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery<PlannerPayload>({
    queryKey: folioQueryKeys.planner(userId),
    queryFn: async () => {
      const res = await fetch('/api/planner', { cache: 'no-store' });
      if (!res.ok) throw new Error('PLANNER_LOAD_FAILED');
      return res.json();
    },
  });

  // Task creation state
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [roundNum, setRoundNum] = useState(2);
  const [estMins, setEstMins] = useState(30);

  // Focus Timer state (default 25m timebox)
  const [presetMinutes, setPresetMinutes] = useState(25);
  const [focusRound, setFocusRound] = useState(2);
  const [focusNote, setFocusNote] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [running, setRunning] = useState(false);
  const [loggedNotice, setLoggedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!running) return;
    if (secondsLeft <= 0) {
      setRunning(false);
      return;
    }
    const timer = setInterval(() => {
      setSecondsLeft((s) => Math.max(0, s - 1));
      setElapsedSeconds((e) => e + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [running, secondsLeft]);

  const upsertTask = useMutation({
    mutationFn: async (task: Record<string, unknown>) => {
      const res = await fetch('/api/planner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ task }),
      });
      if (!res.ok) throw new Error('SAVE_TASK_FAILED');
      return res.json();
    },
    onSuccess: () => {
      setTitle('');
      queryClient.invalidateQueries({ queryKey: folioQueryKeys.planner(userId) });
      queryClient.invalidateQueries({ queryKey: folioQueryKeys.today(userId) });
      queryClient.invalidateQueries({ queryKey: folioQueryKeys.roadmap(userId) });
    },
  });

  const logSession = useMutation({
    mutationFn: async (durationSeconds: number) => {
      const res = await fetch('/api/planner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'log_focus_session',
          roundNumber: focusRound,
          durationSeconds,
          note: focusNote || `Phiên tập trung Vòng ${focusRound}`,
        }),
      });
      if (!res.ok) throw new Error('LOG_SESSION_FAILED');
      return res.json();
    },
    onSuccess: () => {
      setRunning(false);
      setElapsedSeconds(0);
      setSecondsLeft(presetMinutes * 60);
      setFocusNote('');
      setLoggedNotice('Đã lưu phiên thực học vào nhật ký cá nhân.');
      queryClient.invalidateQueries({ queryKey: folioQueryKeys.planner(userId) });
      queryClient.invalidateQueries({ queryKey: folioQueryKeys.today(userId) });
      queryClient.invalidateQueries({ queryKey: folioQueryKeys.insights(userId) });
      setTimeout(() => setLoggedNotice(null), 3500);
    },
  });

  if (isLoading || !data) {
    return <div className="h-72 animate-pulse rounded-panel bg-subtle" />;
  }

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Quản trị thời gian & Timebox"
        title="Kế hoạch tuần & Đồng hồ tập trung"
        description="Lên lịch đầu việc theo hạn nộp và ghi nhận thời lượng tập trung thực tế. Không phát thông báo chứa thông tin cá nhân ra màn hình khóa."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Agenda & Task Timeboxes (7 cols) */}
        <div className="space-y-5 lg:col-span-7">
          <Panel className="p-5">
            <h2 className="text-sm font-semibold text-ink">Thêm việc vào lịch ôn tập</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (title.trim().length < 2) return;
                upsertTask.mutate({
                  title: title.trim(),
                  dueDate: dueDate || null,
                  roundNumber: roundNum,
                  estimatedMinutes: estMins,
                  status: 'todo',
                });
              }}
              className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-6"
            >
              <div className="sm:col-span-6">
                <label htmlFor="pl-title" className="sr-only">
                  Tên công việc
                </label>
                <input
                  id="pl-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ví dụ: Tổng hợp số liệu thị trường FMCG cho vòng Panel..."
                  className="min-h-[42px] w-full rounded-input border border-border bg-surface px-3 text-sm text-ink"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="pl-date" className="block text-[11px] font-medium text-muted">
                  Ngày thực hiện
                </label>
                <input
                  id="pl-date"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="mt-0.5 min-h-[38px] w-full rounded-input border border-border bg-surface px-2.5 text-xs text-ink"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="pl-round" className="block text-[11px] font-medium text-muted">
                  Vòng
                </label>
                <select
                  id="pl-round"
                  value={roundNum}
                  onChange={(e) => setRoundNum(Number(e.target.value))}
                  className="mt-0.5 min-h-[38px] w-full rounded-input border border-border bg-surface px-2.5 text-xs text-ink"
                >
                  <option value={1}>Vòng 1 — CV</option>
                  <option value={2}>Vòng 2 — Test</option>
                  <option value={3}>Vòng 3 — Interview</option>
                  <option value={4}>Vòng 4 — Case/AC</option>
                </select>
              </div>
              <div className="sm:col-span-2 flex items-end gap-2">
                <div className="flex-1">
                  <label htmlFor="pl-mins" className="block text-[11px] font-medium text-muted">
                    Timebox
                  </label>
                  <select
                    id="pl-mins"
                    value={estMins}
                    onChange={(e) => setEstMins(Number(e.target.value))}
                    className="mt-0.5 min-h-[38px] w-full rounded-input border border-border bg-surface px-2 text-xs text-ink"
                  >
                    <option value={25}>25p</option>
                    <option value={45}>45p</option>
                    <option value={60}>60p</option>
                  </select>
                </div>
                <Button type="submit" size="sm" disabled={upsertTask.isPending}>
                  <Plus className="h-4 w-4" />
                  <span>Thêm</span>
                </Button>
              </div>
            </form>
          </Panel>

          <Panel className="p-5">
            <h2 className="text-sm font-semibold text-ink">Agenda công việc & Mốc hạn cá nhân</h2>

            {data.applicationMilestones.length > 0 ? (
              <div className="mt-3 space-y-1.5 border-b border-border pb-3">
                {data.applicationMilestones.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between rounded-input bg-subtle px-3 py-2 text-xs"
                  >
                    <span className="font-medium text-ink">
                      Hạn hồ sơ: {m.company_name} — {m.program_name}
                    </span>
                    <Badge tone="warning">{formatDateVi(m.personal_deadline)}</Badge>
                  </div>
                ))}
              </div>
            ) : null}

            {data.tasks.length === 0 ? (
              <div className="mt-4">
                <EmptyState
                  title="Lịch tuần đang trống"
                  description="Thêm đầu việc có gắn ngày ở biểu mẫu phía trên để phân bổ quỹ thời gian."
                />
              </div>
            ) : (
              <ul className="mt-3 divide-y divide-border">
                {data.tasks.map((t) => {
                  const done = t.status === 'done';
                  return (
                    <li key={t.id} className="flex items-center justify-between gap-3 py-3">
                      <button
                        type="button"
                        onClick={() =>
                          upsertTask.mutate({
                            id: t.id,
                            title: t.title,
                            roundNumber: t.round_number,
                            skillTag: t.skill_tag,
                            dueDate: t.due_date,
                            estimatedMinutes: t.estimated_minutes,
                            status: done ? 'todo' : 'done',
                          })
                        }
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      >
                        {done ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
                        ) : (
                          <Circle className="h-4 w-4 shrink-0 text-muted" />
                        )}
                        <div className="min-w-0">
                          <p
                            className={`text-sm ${
                              done ? 'line-through text-muted' : 'font-medium text-ink'
                            }`}
                          >
                            {t.title}
                          </p>
                          <p className="text-xs text-muted">
                            Vòng {t.round_number} · {t.estimated_minutes} phút
                            {t.due_date ? ` · ${formatDateVi(t.due_date)}` : ''}
                          </p>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        </div>

        {/* Right: Focus Timer & Recent Study Sessions (5 cols) */}
        <div className="space-y-5 lg:col-span-5">
          <Panel className="space-y-4 p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink">Focus Timer</h2>
              <div className="flex gap-1">
                {[25, 45, 60].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setRunning(false);
                      setPresetMinutes(m);
                      setSecondsLeft(m * 60);
                      setElapsedSeconds(0);
                    }}
                    className={`rounded border px-2 py-1 text-xs font-medium ${
                      presetMinutes === m
                        ? 'border-primary bg-accent text-ink'
                        : 'border-border bg-surface text-muted'
                    }`}
                  >
                    {m}p
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-panel border border-border bg-subtle py-6 text-center">
              <p className="font-mono text-4xl font-semibold tracking-tight text-ink">
                {mm}:{ss}
              </p>
              <p className="mt-1 text-xs text-muted">
                Đã tập trung: {Math.floor(elapsedSeconds / 60)} phút {elapsedSeconds % 60} giây
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <select
                aria-label="Vòng đang tập trung"
                value={focusRound}
                onChange={(e) => setFocusRound(Number(e.target.value))}
                className="min-h-[38px] rounded-input border border-border bg-surface px-2.5 text-xs text-ink"
              >
                <option value={1}>Gắn với Vòng 1</option>
                <option value={2}>Gắn với Vòng 2</option>
                <option value={3}>Gắn với Vòng 3</option>
                <option value={4}>Gắn với Vòng 4</option>
              </select>
              <input
                value={focusNote}
                onChange={(e) => setFocusNote(e.target.value)}
                placeholder="Ghi chú ngắn phiên học..."
                className="min-h-[38px] rounded-input border border-border bg-surface px-2.5 text-xs text-ink"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="primary"
                size="sm"
                onClick={() => setRunning((r) => !r)}
              >
                {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{running ? 'Tạm dừng' : 'Bắt đầu tập trung'}</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setRunning(false);
                  setSecondsLeft(presetMinutes * 60);
                  setElapsedSeconds(0);
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Đặt lại</span>
              </Button>
              {elapsedSeconds >= 10 ? (
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={logSession.isPending}
                  onClick={() => logSession.mutate(elapsedSeconds)}
                >
                  Lưu phiên ({Math.max(1, Math.round(elapsedSeconds / 60))}p)
                </Button>
              ) : null}
            </div>

            {loggedNotice ? <p className="text-xs font-medium text-success">{loggedNotice}</p> : null}
          </Panel>

          <Panel className="p-5">
            <h2 className="text-sm font-semibold text-ink">Nhật ký phiên thực học gần đây</h2>
            {data.studySessions.length === 0 ? (
              <p className="mt-3 text-xs text-muted">
                Chưa có phiên nào. Khi bạn nộp bài Aptitude, giải Case, ôn thẻ SRS hoặc lưu Focus
                Timer, hệ thống sẽ tự động ghi lại thời lượng thật tại đây.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-border text-xs">
                {data.studySessions.slice(0, 8).map((s) => (
                  <li key={s.id} className="flex items-center justify-between py-2">
                    <div>
                      <span className="font-medium text-ink">
                        Vòng {s.round_number} · {s.activity_type}
                      </span>
                      {s.note ? <p className="text-muted">{s.note}</p> : null}
                    </div>
                    <span className="text-muted">
                      {Math.max(1, Math.round(s.duration_seconds / 60))} phút ·{' '}
                      {formatDateVi(s.started_at)}
                    </span>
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
