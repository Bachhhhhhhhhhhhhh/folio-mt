'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, Clock, Flag, XCircle } from 'lucide-react';
import { folioQueryKeys } from '@folio/data';
import type { GradedQuestionItem } from '@folio/domain';
import { Badge, Button, EmptyState, Panel } from '@/components/ui';

interface QuestionItem {
  id: string;
  ordinal: number;
  skill_tag: string;
  prompt_text: string;
  exhibit_table: {
    caption?: string;
    headers: string[];
    rows: string[][];
  } | null;
  options: Array<{ id: string; text: string }>;
  provenance_note: string;
}

interface AttemptDetailPayload {
  attempt: {
    id: string;
    mode: 'practice' | 'timed';
    status: 'in_progress' | 'submitted';
    deadline_at: string | null;
    draft_answers: Record<string, string>;
    flagged_questions: string[];
    score_correct: number | null;
    score_total: number | null;
    accuracy_pct: string | null;
    duration_seconds: number | null;
    graded_snapshot: {
      items?: GradedQuestionItem[];
      late_past_deadline?: boolean;
    } | null;
  };
  questionSet: {
    id: string;
    title: string;
    category: string;
    provenance_label: string;
  };
  questions: QuestionItem[];
  remainingSeconds: number | null;
  skillBreakdown: Array<{
    skillTag: string;
    correct: number;
    total: number;
    accuracyPct: number;
  }>;
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function ExamClient({
  userId,
  attemptId,
}: {
  userId: string;
  attemptId: string;
}) {
  const queryClient = useQueryClient();
  const { data, isLoading, refetch } = useQuery<AttemptDetailPayload>({
    queryKey: folioQueryKeys.aptitudeAttempt(userId, attemptId),
    queryFn: async () => {
      const res = await fetch(`/api/aptitude/${attemptId}`, { cache: 'no-store' });
      if (!res.ok) throw new Error('ATTEMPT_LOAD_FAILED');
      return res.json();
    },
  });

  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [flagged, setFlagged] = useState<string[]>([]);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [submitting, setSubmitting] = useState(false);
  const initializedRef = useRef(false);
  const autoSubmittedRef = useRef(false);

  useEffect(() => {
    if (data && !initializedRef.current) {
      setAnswers(data.attempt.draft_answers ?? {});
      setFlagged(data.attempt.flagged_questions ?? []);
      setSecondsLeft(data.remainingSeconds);
      initializedRef.current = true;
    }
  }, [data]);

  const submitExam = useCallback(
    async (finalAnswers: Record<string, string>) => {
      if (submitting) return;
      setSubmitting(true);
      try {
        const res = await fetch(`/api/aptitude/${attemptId}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ answers: finalAnswers }),
        });
        if (res.ok) {
          await refetch();
          queryClient.invalidateQueries({ queryKey: folioQueryKeys.aptitudeSets(userId) });
          queryClient.invalidateQueries({ queryKey: folioQueryKeys.today(userId) });
          queryClient.invalidateQueries({ queryKey: folioQueryKeys.insights(userId) });
        }
      } finally {
        setSubmitting(false);
      }
    },
    [attemptId, queryClient, refetch, submitting, userId]
  );

  // Server deadline countdown tick for Timed mode
  useEffect(() => {
    if (
      !data ||
      data.attempt.status !== 'in_progress' ||
      data.attempt.mode !== 'timed' ||
      secondsLeft === null
    ) {
      return;
    }
    if (secondsLeft <= 0) {
      if (!autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        submitExam(answers);
      }
      return;
    }
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev !== null ? Math.max(0, prev - 1) : null));
    }, 1000);
    return () => clearInterval(timer);
  }, [answers, data, secondsLeft, submitExam]);

  const persistDraft = async (
    nextAnswers: Record<string, string>,
    nextFlagged: string[]
  ) => {
    setSaveState('saving');
    try {
      const res = await fetch(`/api/aptitude/${attemptId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          draftAnswers: nextAnswers,
          flaggedQuestions: nextFlagged,
        }),
      });
      if (res.ok) {
        setSaveState('saved');
      }
    } catch {
      // Keep local state safe
    }
  };

  if (isLoading || !data) {
    return <div className="h-80 animate-pulse rounded-panel bg-subtle" />;
  }

  const questions = data.questions;
  if (questions.length === 0) {
    return <EmptyState title="Đề thi chưa có câu hỏi" description="Vui lòng chọn đề khác." />;
  }

  // =========================================================================
  // SUBMITTED RESULT & TRANSPARENT REVIEW VIEW
  // =========================================================================
  if (data.attempt.status === 'submitted') {
    const gradedMap = new Map(
      (data.attempt.graded_snapshot?.items ?? []).map((item) => [item.question_id, item])
    );

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
          <div>
            <Link
              href="/aptitude"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Quay lại danh sách đề
            </Link>
            <h1 className="mt-1 text-xl font-semibold text-ink">{data.questionSet.title}</h1>
          </div>
          <Badge tone="success">Đã chấm điểm (Idempotent Snapshot)</Badge>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Panel className="p-4">
            <p className="text-xs text-muted">Độ chính xác</p>
            <p data-testid="quiz-result-score" className="mt-1 text-2xl font-semibold text-ink">
              {data.attempt.score_correct} / {data.attempt.score_total} (
              {Math.round(Number(data.attempt.accuracy_pct ?? 0))}%)
            </p>
          </Panel>
          <Panel className="p-4">
            <p className="text-xs text-muted">Thời gian hoàn thành</p>
            <p className="mt-1 text-2xl font-semibold text-ink">
              {data.attempt.duration_seconds ?? 0} giây
            </p>
          </Panel>
          <Panel className="p-4">
            <p className="text-xs text-muted">Chế độ thi</p>
            <p className="mt-1 text-lg font-semibold text-ink">
              {data.attempt.mode === 'timed' ? 'Timed Mock' : 'Practice'}
            </p>
          </Panel>
        </div>

        {data.skillBreakdown.length > 0 ? (
          <Panel className="p-5">
            <h2 className="text-sm font-semibold text-ink">Phân tích theo nhóm kỹ năng</h2>
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {data.skillBreakdown.map((sk) => (
                <div
                  key={sk.skillTag}
                  className="flex items-center justify-between rounded-input border border-border bg-subtle/40 px-3 py-2 text-xs"
                >
                  <span className="font-medium text-ink">{sk.skillTag}</span>
                  <span className="font-semibold text-primary">
                    {sk.correct}/{sk.total} ({sk.accuracyPct}%)
                  </span>
                </div>
              ))}
            </div>
          </Panel>
        ) : null}

        <div className="space-y-4">
          {questions.map((q) => {
            const g = gradedMap.get(q.id);
            return (
              <Panel key={q.id} className="space-y-3 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-muted">
                    Câu {q.ordinal} · {q.skill_tag}
                  </span>
                  {g?.is_correct ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-success">
                      <CheckCircle2 className="h-4 w-4" /> Chính xác
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-danger">
                      <XCircle className="h-4 w-4" /> Cần xem lại
                    </span>
                  )}
                </div>

                <p className="text-sm leading-relaxed text-ink">{q.prompt_text}</p>

                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {q.options.map((opt) => {
                    const isCorrect = g?.correct_option_id === opt.id;
                    const isChosen = g?.selected_option_id === opt.id;
                    return (
                      <div
                        key={opt.id}
                        className={`rounded-input border px-3 py-2 text-xs ${
                          isCorrect
                            ? 'border-success bg-success-subtle font-medium text-ink'
                            : isChosen
                              ? 'border-danger bg-danger-subtle text-ink'
                              : 'border-border bg-surface text-muted'
                        }`}
                      >
                        <strong>{opt.id}.</strong> {opt.text}
                      </div>
                    );
                  })}
                </div>

                {g?.explanation_text ? (
                  <div className="rounded-input bg-subtle p-3 text-xs leading-relaxed text-ink">
                    <strong>Giải thích: </strong>
                    {g.explanation_text}
                    {g.is_illustrative_sjt ? (
                      <p className="mt-1 text-[11px] text-muted">
                        Lưu ý: Phản hồi SJT chỉ là rubric luyện tập minh họa, không khẳng định thang
                        chấm nội bộ của bất kỳ nhà tuyển dụng cụ thể nào.
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </Panel>
            );
          })}
        </div>
      </div>
    );
  }

  // =========================================================================
  // ACTIVE EXAM RUNNER VIEW
  // =========================================================================
  const currentQ = questions[currentIdx]!;
  const isFlagged = flagged.includes(currentQ.id);

  const selectOption = (optId: string) => {
    const next = { ...answers, [currentQ.id]: optId };
    setAnswers(next);
    persistDraft(next, flagged);
  };

  const toggleFlag = () => {
    const next = isFlagged
      ? flagged.filter((id) => id !== currentQ.id)
      : [...flagged, currentQ.id];
    setFlagged(next);
    persistDraft(answers, next);
  };

  return (
    <div className="space-y-4">
      {/* Exam Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div>
          <p className="text-xs text-muted">{data.questionSet.provenance_label}</p>
          <h1 className="text-base font-semibold text-ink sm:text-lg">{data.questionSet.title}</h1>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs text-muted">
            {saveState === 'saving' ? 'Đang lưu nháp...' : saveState === 'saved' ? 'Đã lưu nháp' : ''}
          </span>
          {data.attempt.mode === 'timed' && secondsLeft !== null ? (
            <div
              role="timer"
              aria-label="Thời gian còn lại"
              className={`inline-flex items-center gap-1.5 rounded-input border px-3 py-1.5 font-mono text-sm font-semibold ${
                secondsLeft <= 60
                  ? 'border-danger bg-danger-subtle text-danger'
                  : 'border-border bg-surface text-ink'
              }`}
            >
              <Clock className="h-4 w-4" />
              <span>{formatClock(secondsLeft)}</span>
            </div>
          ) : (
            <Badge tone="neutral">Luyện tập không giới hạn giờ</Badge>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Question Content & Exhibit Table (8 cols) */}
        <Panel className="space-y-5 p-5 sm:p-6 lg:col-span-8">
          <div className="flex items-center justify-between gap-2">
            <Badge tone="primary">
              Câu {currentQ.ordinal} / {questions.length} · {currentQ.skill_tag}
            </Badge>
            <Button
              variant={isFlagged ? 'primary' : 'secondary'}
              size="sm"
              onClick={toggleFlag}
            >
              <Flag className="h-3.5 w-3.5" />
              <span>{isFlagged ? 'Đã đánh dấu xem lại' : 'Đánh dấu xem lại'}</span>
            </Button>
          </div>

          {currentQ.exhibit_table ? (
            <div className="overflow-x-auto rounded-input border border-border">
              <table className="w-full text-left text-xs">
                {currentQ.exhibit_table.caption ? (
                  <caption className="border-b border-border bg-subtle px-3 py-2 text-left font-semibold text-ink">
                    {currentQ.exhibit_table.caption}
                  </caption>
                ) : null}
                <thead className="border-b border-border bg-subtle/60 text-muted">
                  <tr>
                    {currentQ.exhibit_table.headers.map((h) => (
                      <th key={h} scope="col" className="px-3 py-2 font-medium">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border bg-surface">
                  {currentQ.exhibit_table.rows.map((row, rIdx) => (
                    <tr key={rIdx}>
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          className={`px-3 py-2 ${cIdx === 0 ? 'font-medium text-ink' : 'text-ink'}`}
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          <p className="text-sm font-medium leading-relaxed text-ink sm:text-base">
            {currentQ.prompt_text}
          </p>

          <div role="radiogroup" aria-label={`Phương án câu ${currentQ.ordinal}`} className="space-y-2.5">
            {currentQ.options.map((opt) => {
              const selected = answers[currentQ.id] === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  data-testid={`quiz-option-${opt.id}`}
                  onClick={() => selectOption(opt.id)}
                  className={`flex min-h-[46px] w-full items-start gap-3 rounded-input border p-3 text-left text-sm transition-colors ${
                    selected
                      ? 'border-primary bg-accent font-medium text-ink'
                      : 'border-border bg-surface text-ink hover:bg-subtle'
                  }`}
                >
                  <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded border border-border bg-surface text-xs font-semibold">
                    {opt.id}
                  </span>
                  <span className="pt-0.5 leading-relaxed">{opt.text}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
            <Button
              variant="secondary"
              size="sm"
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
            >
              Câu trước
            </Button>

            {currentIdx < questions.length - 1 ? (
              <Button
                variant="primary"
                size="sm"
                data-testid="quiz-next-question"
                onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
              >
                Câu tiếp theo
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                data-testid="quiz-submit-btn"
                disabled={submitting}
                onClick={() => submitExam(answers)}
              >
                {submitting ? 'Đang chấm bài...' : 'Nộp bài & Xem kết quả'}
              </Button>
            )}
          </div>
        </Panel>

        {/* Question Navigator & Submit Panel (4 cols) */}
        <aside className="space-y-4 lg:col-span-4">
          <Panel className="p-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
              Bảng điều hướng câu hỏi
            </h2>
            <div className="mt-3 grid grid-cols-5 gap-2">
              {questions.map((q, idx) => {
                const answered = Boolean(answers[q.id]);
                const qFlagged = flagged.includes(q.id);
                const active = idx === currentIdx;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentIdx(idx)}
                    aria-label={`Chuyển tới câu ${q.ordinal}`}
                    className={`relative flex min-h-[42px] items-center justify-center rounded-input border text-xs font-semibold transition-colors ${
                      active
                        ? 'border-primary bg-primary text-primary-fg'
                        : answered
                          ? 'border-primary/40 bg-accent text-ink'
                          : 'border-border bg-surface text-muted hover:bg-subtle'
                    }`}
                  >
                    {q.ordinal}
                    {qFlagged ? (
                      <span
                        aria-hidden="true"
                        className="absolute right-1 top-1 h-2 w-2 rounded-full bg-warning"
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 border-t border-border pt-4">
              <p className="mb-2.5 text-xs text-muted">
                Đã trả lời {Object.keys(answers).length} / {questions.length} câu
              </p>
              <Button
                variant="primary"
                className="w-full"
                data-testid="quiz-sidebar-submit-btn"
                disabled={submitting}
                onClick={() => submitExam(answers)}
              >
                {submitting ? 'Đang nộp...' : 'Nộp bài ngay'}
              </Button>
            </div>
          </Panel>
        </aside>
      </div>
    </div>
  );
}
