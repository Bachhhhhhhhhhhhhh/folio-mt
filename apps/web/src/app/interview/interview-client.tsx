'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Clock, Download, FileUp, Lock, Plus, Search, Trash2 } from 'lucide-react';
import { folioQueryKeys } from '@folio/data';
import { Badge, Button, PageHeader, Panel } from '@/components/ui';

interface StarStory {
  id: string;
  title: string;
  competency_tags: string[];
  situation_md: string;
  task_md: string;
  action_md: string;
  result_md: string;
  metrics_evidence: string;
  follow_up_qa: string;
  updated_at: string;
}

interface InterviewPayload {
  questions: Array<{
    id: string;
    competency: string;
    round_type: string;
    prompt_vi: string;
    prompt_en: string;
    rubric_points: string[];
  }>;
  starStories: StarStory[];
  cvChecklistItems: Array<{
    id: string;
    category: string;
    label: string;
  }>;
  cvProfile: {
    target_function: string;
    checklist_state: Record<string, boolean>;
    private_cv_filename: string | null;
    private_cv_bytes?: number | null;
    private_notes: string;
  };
}

export function InterviewClient({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'star' | 'cv' | 'questions'>('star');

  const { data, isLoading } = useQuery<InterviewPayload>({
    queryKey: folioQueryKeys.interview(userId),
    queryFn: async () => {
      const res = await fetch('/api/interview', { cache: 'no-store' });
      if (!res.ok) throw new Error('INTERVIEW_LOAD_FAILED');
      return res.json();
    },
  });

  // STAR Editor state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [tagsText, setTagsText] = useState('Leadership, Ownership');
  const [situation, setSituation] = useState('');
  const [taskText, setTaskText] = useState('');
  const [actionText, setActionText] = useState('');
  const [resultText, setResultText] = useState('');
  const [metrics, setMetrics] = useState('');

  // CV Checklist state
  const [targetFunction, setTargetFunction] = useState('General Management / Commercial');
  const [checklist, setChecklist] = useState<Record<string, boolean>>({});
  const [cvMsg, setCvMsg] = useState<string | null>(null);

  // Practice Timer for Digital Interview (120s default)
  const [timerSec, setTimerSec] = useState(120);
  const [timerRunning, setTimerRunning] = useState(false);

  // Interview question bank search, round filter & pagination
  const [qSearch, setQSearch] = useState('');
  const [qRound, setQRound] = useState('all');
  const [qPage, setQPage] = useState(1);
  const Q_PAGE_SIZE = 20;

  const filteredQuestions = useMemo(() => {
    const list = data?.questions ?? [];
    const q = qSearch.trim().toLowerCase();
    return list.filter((item) => {
      if (qRound !== 'all' && item.round_type !== qRound) return false;
      if (!q) return true;
      return (
        item.prompt_vi.toLowerCase().includes(q) ||
        item.prompt_en.toLowerCase().includes(q) ||
        item.competency.toLowerCase().includes(q)
      );
    });
  }, [data?.questions, qRound, qSearch]);

  const qTotalPages = Math.max(1, Math.ceil(filteredQuestions.length / Q_PAGE_SIZE));
  const qSafePage = Math.min(qPage, qTotalPages);
  const pagedQuestions = useMemo(
    () => filteredQuestions.slice((qSafePage - 1) * Q_PAGE_SIZE, qSafePage * Q_PAGE_SIZE),
    [filteredQuestions, qSafePage]
  );

  useEffect(() => {
    if (data?.cvProfile) {
      setTargetFunction(data.cvProfile.target_function || 'General Management / Commercial');
      setChecklist(data.cvProfile.checklist_state ?? {});
    }
  }, [data?.cvProfile]);

  useEffect(() => {
    if (!timerRunning) return;
    if (timerSec <= 0) {
      setTimerRunning(false);
      return;
    }
    const id = setInterval(() => setTimerSec((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [timerRunning, timerSec]);

  const starMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/interview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'upsert_star',
          story: {
            id: editingId ?? undefined,
            title,
            competencyTags: tagsText
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean),
            situationMd: situation,
            taskMd: taskText,
            actionMd: actionText,
            resultMd: resultText,
            metricsEvidence: metrics,
          },
        }),
      });
      if (!res.ok) throw new Error('STAR_SAVE_FAILED');
      return res.json();
    },
    onSuccess: () => {
      setEditingId(null);
      setTitle('');
      setSituation('');
      setTaskText('');
      setActionText('');
      setResultText('');
      setMetrics('');
      queryClient.invalidateQueries({ queryKey: folioQueryKeys.interview(userId) });
      queryClient.invalidateQueries({ queryKey: folioQueryKeys.today(userId) });
    },
  });

  const deleteStar = useMutation({
    mutationFn: async (storyId: string) => {
      await fetch('/api/interview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete_star', storyId }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: folioQueryKeys.interview(userId) });
    },
  });

  const saveChecklist = async (nextChecklist: Record<string, boolean>, nextFn = targetFunction) => {
    setChecklist(nextChecklist);
    await fetch('/api/interview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'save_cv_checklist',
        targetFunction: nextFn,
        checklistState: nextChecklist,
      }),
    });
    queryClient.invalidateQueries({ queryKey: folioQueryKeys.interview(userId) });
  };

  const handleCvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCvMsg('Đang kiểm tra magic bytes & lưu vào vùng riêng tư...');
    const fd = new FormData();
    fd.append('file', file);
    const res = await fetch('/api/interview/cv-upload', {
      method: 'POST',
      body: fd,
    });
    const json = (await res.json()) as { ok?: boolean; filename?: string; error?: string };
    if (!res.ok) {
      setCvMsg(json.error ?? 'Tải tệp thất bại.');
    } else {
      setCvMsg(`Đã lưu riêng tư: ${json.filename}`);
      queryClient.invalidateQueries({ queryKey: folioQueryKeys.interview(userId) });
    }
    e.target.value = '';
  };

  const handleSignedCvDownload = async () => {
    const res = await fetch('/api/interview/cv-upload');
    const json = (await res.json()) as { signedUrl?: string };
    if (res.ok && json.signedUrl) {
      window.open(json.signedUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const handleDeleteCv = async () => {
    await fetch('/api/interview/cv-upload', { method: 'DELETE' });
    setCvMsg('Đã xóa tệp CV khỏi vùng lưu trữ cá nhân.');
    queryClient.invalidateQueries({ queryKey: folioQueryKeys.interview(userId) });
  };

  if (isLoading || !data) {
    return <div className="h-72 animate-pulse rounded-panel bg-subtle" />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Vòng 1, 3 & 4 — Hồ sơ, Phỏng vấn hành vi & Assessment Centre"
        title="Ngân hàng STAR, Checklist CV riêng & Câu hỏi Năng lực"
        description="Mọi câu chuyện STAR và tệp CV tải lên chỉ thuộc quyền sở hữu của tài khoản bạn (không bao giờ chia sẻ mặc định sang nhóm)."
        actions={
          <div className="inline-flex flex-wrap rounded-input border border-border bg-surface p-1">
            <button
              type="button"
              onClick={() => setTab('star')}
              className={`min-h-[36px] rounded px-3 text-xs font-medium ${
                tab === 'star' ? 'bg-primary text-primary-fg' : 'text-muted hover:text-ink'
              }`}
            >
              STAR Stories ({data.starStories.length})
            </button>
            <button
              type="button"
              data-testid="tab-cv-checklist"
              onClick={() => setTab('cv')}
              className={`min-h-[36px] rounded px-3 text-xs font-medium ${
                tab === 'cv' ? 'bg-primary text-primary-fg' : 'text-muted hover:text-ink'
              }`}
            >
              CV Checklist & Lưu trữ riêng
            </button>
            <button
              type="button"
              onClick={() => setTab('questions')}
              className={`min-h-[36px] rounded px-3 text-xs font-medium ${
                tab === 'questions' ? 'bg-primary text-primary-fg' : 'text-muted hover:text-ink'
              }`}
            >
              Câu hỏi & Bấm giờ AC ({data.questions.length})
            </button>
          </div>
        }
      />

      {tab === 'star' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* STAR Editor (6 cols) */}
          <Panel className="p-5 lg:col-span-6">
            <h2 className="text-base font-semibold text-ink">
              {editingId ? 'Chỉnh sửa câu chuyện STAR' : 'Thêm câu chuyện STAR mới'}
            </h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (title.trim().length < 2) return;
                starMutation.mutate();
              }}
              className="mt-4 space-y-3"
            >
              <div>
                <label htmlFor="star-title" className="block text-xs font-medium text-ink">
                  Tiêu đề câu chuyện
                </label>
                <input
                  id="star-title"
                  data-testid="star-title-input"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ví dụ: Cải tiến quy trình kiểm tồn kho sự kiện trường..."
                  className="mt-1 min-h-[40px] w-full rounded-input border border-border bg-surface px-3 text-sm text-ink"
                />
              </div>
              <div>
                <label htmlFor="star-tags" className="block text-xs font-medium text-ink">
                  Nhóm năng lực (cách nhau dấu phẩy)
                </label>
                <input
                  id="star-tags"
                  value={tagsText}
                  onChange={(e) => setTagsText(e.target.value)}
                  className="mt-1 min-h-[38px] w-full rounded-input border border-border bg-surface px-3 text-xs text-ink"
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="star-s" className="block text-xs font-medium text-ink">
                    Situation (Bối cảnh ~10%)
                  </label>
                  <textarea
                    id="star-s"
                    rows={3}
                    value={situation}
                    onChange={(e) => setSituation(e.target.value)}
                    className="mt-1 w-full rounded-input border border-border bg-surface p-2.5 text-xs text-ink"
                  />
                </div>
                <div>
                  <label htmlFor="star-t" className="block text-xs font-medium text-ink">
                    Task (Mục tiêu & Thách thức ~10%)
                  </label>
                  <textarea
                    id="star-t"
                    rows={3}
                    value={taskText}
                    onChange={(e) => setTaskText(e.target.value)}
                    className="mt-1 w-full rounded-input border border-border bg-surface p-2.5 text-xs text-ink"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="star-a" className="block text-xs font-medium text-ink">
                  Action (Hành động cá nhân trực tiếp của bạn ~55%)
                </label>
                <textarea
                  id="star-a"
                  data-testid="star-action-input"
                  rows={4}
                  value={actionText}
                  onChange={(e) => setActionText(e.target.value)}
                  placeholder="Tôi đã trực tiếp phân tích..., thuyết phục..., triển khai..."
                  className="mt-1 w-full rounded-input border border-border bg-surface p-2.5 text-xs text-ink"
                />
              </div>
              <div>
                <label htmlFor="star-r" className="block text-xs font-medium text-ink">
                  Result & Metrics (Kết quả định lượng & Bài học ~25%)
                </label>
                <textarea
                  id="star-r"
                  data-testid="star-result-input"
                  rows={3}
                  value={resultText}
                  onChange={(e) => setResultText(e.target.value)}
                  placeholder="Giảm 22% thời gian chờ, đạt 95% độ chính xác..."
                  className="mt-1 w-full rounded-input border border-border bg-surface p-2.5 text-xs text-ink"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-1">
                {editingId ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setEditingId(null);
                      setTitle('');
                    }}
                  >
                    Hủy sửa
                  </Button>
                ) : null}
                <Button
                  type="submit"
                  data-testid="save-star-btn"
                  disabled={starMutation.isPending}
                >
                  <Plus className="h-4 w-4" />
                  <span>{editingId ? 'Cập nhật câu chuyện' : 'Lưu vào ngân hàng STAR'}</span>
                </Button>
              </div>
            </form>
          </Panel>

          {/* Saved STAR Stories List (6 cols) */}
          <div className="space-y-3 lg:col-span-6">
            {data.starStories.length === 0 ? (
              <Panel className="p-6 text-xs leading-relaxed text-muted">
                Chưa có câu chuyện STAR nào. Hãy chuẩn bị ít nhất 5 câu chuyện thực tế của cá nhân
                bạn cho các nhóm năng lực: Dẫn dắt không chức danh, Giải quyết xung đột, Thất bại &
                Học hỏi, Ra quyết định thiếu dữ liệu, Tối ưu quy trình.
              </Panel>
            ) : (
              data.starStories.map((st) => (
                <Panel key={st.id} className="space-y-2.5 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-ink">{st.title}</h3>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {st.competency_tags.map((tg) => (
                          <Badge key={tg} tone="primary">
                            {tg}
                          </Badge>
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setEditingId(st.id);
                          setTitle(st.title);
                          setTagsText(st.competency_tags.join(', '));
                          setSituation(st.situation_md);
                          setTaskText(st.task_md);
                          setActionText(st.action_md);
                          setResultText(st.result_md);
                        }}
                      >
                        Sửa
                      </Button>
                      <button
                        type="button"
                        aria-label="Xóa câu chuyện STAR"
                        onClick={() => deleteStar.mutate(st.id)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded text-muted hover:bg-danger-subtle hover:text-danger"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  {st.action_md ? (
                    <p className="text-xs leading-relaxed text-muted">
                      <strong className="text-ink">Action:</strong> {st.action_md}
                    </p>
                  ) : null}
                  {st.result_md ? (
                    <p className="text-xs leading-relaxed text-muted">
                      <strong className="text-ink">Result:</strong> {st.result_md}
                    </p>
                  ) : null}
                </Panel>
              ))
            )}
          </div>
        </div>
      ) : tab === 'cv' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Panel className="space-y-4 p-5 lg:col-span-7">
            <h2 className="text-base font-semibold text-ink">Checklist rà soát CV 1 trang chuẩn MT</h2>
            <div>
              <label htmlFor="cv-track" className="block text-xs font-medium text-ink">
                Phòng ban (Function) định hướng của bản CV này
              </label>
              <input
                id="cv-track"
                value={targetFunction}
                onChange={(e) => setTargetFunction(e.target.value)}
                onBlur={() => saveChecklist(checklist, targetFunction)}
                className="mt-1 min-h-[40px] w-full rounded-input border border-border bg-surface px-3 text-sm text-ink"
              />
            </div>

            <ul className="divide-y divide-border">
              {data.cvChecklistItems.map((item) => {
                const checked = Boolean(checklist[item.id]);
                return (
                  <li key={item.id} className="py-3">
                    <label className="flex cursor-pointer items-start gap-3">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          const next = { ...checklist, [item.id]: !checked };
                          saveChecklist(next);
                        }}
                        className="mt-0.5 h-4 w-4 accent-[#3B5D46]"
                      />
                      <div className="text-xs leading-relaxed">
                        <span className="font-semibold text-ink">{item.category}: </span>
                        <span className="text-muted">{item.label}</span>
                      </div>
                    </label>
                  </li>
                );
              })}
            </ul>
          </Panel>

          <Panel className="space-y-4 p-5 lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-ink">Vùng lưu CV cá nhân biệt lập</h2>
              <Badge tone="neutral">
                <Lock className="mr-1 h-3 w-3" /> Private Bucket
              </Badge>
            </div>
            <p className="text-xs leading-relaxed text-muted">
              Thư mục CV cũ trên Google Drive không được hệ thống quét hay nhập tự động. Bạn chỉ tự
              tải bản CV của riêng mình lên vùng <code className="font-mono">personal-docs/[uid]</code>{' '}
              (chỉ nhận PDF hoặc DOCX không macro, tối đa 5 MB, liên kết tải có chữ ký hết hạn sau
              120 giây).
            </p>

            {data.cvProfile.private_cv_filename ? (
              <div className="rounded-input border border-border bg-subtle p-3.5 text-xs">
                <p className="font-semibold text-ink">{data.cvProfile.private_cv_filename}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button variant="secondary" size="sm" onClick={handleSignedCvDownload}>
                    <Download className="h-3.5 w-3.5" />
                    <span>Tải qua Signed URL (120s)</span>
                  </Button>
                  <Button variant="danger" size="sm" onClick={handleDeleteCv}>
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Xóa tệp CV</span>
                  </Button>
                </div>
              </div>
            ) : null}

            <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-input bg-primary px-4 py-2 text-xs font-medium text-primary-fg hover:bg-primary-hover">
              <FileUp className="h-4 w-4" />
              <span>Chọn tệp PDF / DOCX để tải lên vùng riêng</span>
              <input
                type="file"
                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={handleCvUpload}
                className="sr-only"
              />
            </label>

            {cvMsg ? <p className="text-xs font-medium text-primary">{cvMsg}</p> : null}
          </Panel>
        </div>
      ) : (
        <div className="space-y-4">
          <Panel className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <h2 className="text-sm font-semibold text-ink">
                Đồng hồ bấm giờ luyện trả lời Digital Interview / Executive Pitch
              </h2>
              <p className="text-xs text-muted">
                Không thu âm/ghi hình mặc định; hoàn toàn giữ quyền riêng tư cho người luyện nói.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-input border border-border bg-subtle px-3 py-1.5 font-mono text-base font-semibold text-ink">
                <Clock className="mr-1.5 inline h-4 w-4" />
                {Math.floor(timerSec / 60)}:{String(timerSec % 60).padStart(2, '0')}
              </span>
              <Button
                variant="primary"
                size="sm"
                onClick={() => setTimerRunning((r) => !r)}
              >
                {timerRunning ? 'Tạm dừng' : 'Bắt đầu 2 phút'}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setTimerRunning(false);
                  setTimerSec(120);
                }}
              >
                Đặt lại
              </Button>
            </div>
          </Panel>

          <div className="flex flex-col gap-3 rounded-panel border border-border bg-surface p-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                type="search"
                value={qSearch}
                onChange={(e) => {
                  setQSearch(e.target.value);
                  setQPage(1);
                }}
                placeholder="Tìm theo nhóm năng lực, ngành hàng hoặc từ khóa Việt/Anh..."
                className="min-h-[40px] w-full rounded-input border border-border bg-bg pl-9 pr-3 text-xs text-ink placeholder:text-muted focus:border-primary focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'all', label: 'Tất cả vòng' },
                { id: 'behavioral', label: 'Behavioral' },
                { id: 'digital_hirevue', label: 'Digital HireVue' },
                { id: 'functional', label: 'Functional' },
                { id: 'assessment_centre', label: 'Assessment Centre' },
              ].map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    setQRound(r.id);
                    setQPage(1);
                  }}
                  className={`min-h-[34px] rounded-input border px-2.5 text-xs font-medium ${
                    qRound === r.id
                      ? 'border-primary bg-accent text-ink'
                      : 'border-border bg-bg text-muted hover:bg-subtle'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-muted">
            <span>
              Hiển thị <strong className="text-ink">{pagedQuestions.length}</strong> /{' '}
              <strong className="text-ink">{filteredQuestions.length}</strong> câu hỏi song ngữ
            </span>
            <span>
              Trang {qSafePage} / {qTotalPages}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {pagedQuestions.map((q) => (
              <Panel key={q.id} className="space-y-2.5 p-5">
                <div className="flex items-center justify-between">
                  <Badge tone="primary">{q.competency}</Badge>
                  <span className="text-xs text-muted">{q.round_type}</span>
                </div>
                <p className="text-sm font-semibold leading-snug text-ink">{q.prompt_vi}</p>
                <p className="text-xs italic text-muted">{q.prompt_en}</p>
                <ul className="space-y-1 border-t border-border pt-2.5 text-xs text-muted">
                  {q.rubric_points.map((pt, idx) => (
                    <li key={idx}>• {pt}</li>
                  ))}
                </ul>
              </Panel>
            ))}
          </div>

          {qTotalPages > 1 ? (
            <div className="flex items-center justify-between border-t border-border pt-4">
              <Button
                variant="secondary"
                size="sm"
                disabled={qSafePage <= 1}
                onClick={() => {
                  setQPage((p) => Math.max(1, p - 1));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Trang trước</span>
              </Button>
              <span className="text-xs font-medium text-muted">
                Trang {qSafePage} / {qTotalPages}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={qSafePage >= qTotalPages}
                onClick={() => {
                  setQPage((p) => Math.min(qTotalPages, p + 1));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              >
                <span>Trang sau</span>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
