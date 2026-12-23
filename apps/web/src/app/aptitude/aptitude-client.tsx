'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Clock, Play, Search, Shuffle } from 'lucide-react';
import { folioQueryKeys } from '@folio/data';
import { formatDateVi } from '@folio/domain';
import { Badge, Button, PageHeader, Panel } from '@/components/ui';

interface QuestionSetRow {
  id: string;
  slug: string;
  title: string;
  category: string;
  description: string;
  time_limit_seconds: number;
  question_count: number;
  difficulty: string;
  provenance_label: string;
}

interface AttemptRow {
  id: string;
  title: string;
  category: string;
  mode: 'practice' | 'timed';
  status: 'in_progress' | 'submitted';
  started_at: string;
  submitted_at: string | null;
  score_correct: number | null;
  score_total: number | null;
  accuracy_pct: string | null;
  duration_seconds: number | null;
}

const PAGE_SIZE = 20;

const CATEGORY_TABS = [
  { id: 'all', label: 'Tất cả' },
  { id: 'numerical', label: 'Numerical' },
  { id: 'verbal', label: 'Verbal (T/F/CS)' },
  { id: 'logical', label: 'Logical' },
  { id: 'sjt', label: 'SJT' },
  { id: 'mixed_mock', label: 'Mixed Mock' },
] as const;

const DIFFICULTY_OPTIONS = [
  { id: 'all', label: 'Mọi độ khó' },
  { id: 'foundation', label: 'Nền tảng' },
  { id: 'core', label: 'Cốt lõi' },
  { id: 'advanced', label: 'Nâng cao' },
] as const;

export function AptitudeClient({ userId }: { userId: string }) {
  const router = useRouter();
  const [startingKey, setStartingKey] = useState<string | null>(null);
  const [category, setCategory] = useState<string>('all');
  const [difficulty, setDifficulty] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery<{
    questionSets: QuestionSetRow[];
    attempts: AttemptRow[];
  }>({
    queryKey: folioQueryKeys.aptitudeSets(userId),
    queryFn: async () => {
      const res = await fetch('/api/aptitude', { cache: 'no-store' });
      if (!res.ok) throw new Error('APTITUDE_LOAD_FAILED');
      return res.json();
    },
  });

  const filteredSets = useMemo(() => {
    const list = data?.questionSets ?? [];
    const q = searchQuery.trim().toLowerCase();
    return list.filter((qs) => {
      if (category !== 'all' && qs.category !== category) return false;
      if (difficulty !== 'all' && qs.difficulty !== difficulty) return false;
      if (!q) return true;
      return (
        qs.title.toLowerCase().includes(q) ||
        qs.description.toLowerCase().includes(q) ||
        qs.category.toLowerCase().includes(q)
      );
    });
  }, [data?.questionSets, category, difficulty, searchQuery]);

  const totalQuestionsCount = useMemo(
    () => (data?.questionSets ?? []).reduce((sum, s) => sum + (s.question_count ?? 0), 0),
    [data?.questionSets]
  );

  const totalPages = Math.max(1, Math.ceil(filteredSets.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageSets = useMemo(
    () => filteredSets.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredSets, safePage]
  );

  const startAttempt = async (questionSetId: string, mode: 'practice' | 'timed') => {
    setStartingKey(`${questionSetId}:${mode}`);
    try {
      const res = await fetch('/api/aptitude', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionSetId, mode }),
      });
      const json = (await res.json()) as { attempt?: { id: string } };
      if (res.ok && json.attempt?.id) {
        router.push(`/aptitude/${json.attempt.id}`);
      }
    } finally {
      setStartingKey(null);
    }
  };

  const startRandomTimed = () => {
    if (filteredSets.length === 0) return;
    const pick = filteredSets[Math.floor(Math.random() * filteredSets.length)];
    if (pick) void startAttempt(pick.id, 'timed');
  };

  if (isLoading || !data) {
    return <div className="h-72 animate-pulse rounded-panel bg-subtle" />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Vòng 2 — Online Assessment"
        title="Luyện thi Aptitude & Situational Judgement"
        description={`Ngân hàng ${data.questionSets.length} bộ đề (${totalQuestionsCount.toLocaleString('vi-VN')} câu hỏi tự soạn chuẩn khung năng lực MT). Ở chế độ bấm giờ (Timed), đáp án được khóa hoàn toàn trên máy chủ cho đến khi nộp bài.`}
      />

      {/* Category Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {CATEGORY_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setCategory(tab.id);
              setPage(1);
            }}
            className={`min-h-[36px] rounded-input border px-3 text-xs font-medium ${
              category === tab.id
                ? 'border-primary bg-accent text-ink'
                : 'border-border bg-surface text-muted hover:bg-subtle'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Search, Difficulty Filter & Random Timed Mock */}
      <div className="flex flex-col gap-3 rounded-panel border border-border bg-surface p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Tìm theo mã đề, ngành hàng (FMCG, Ngân hàng, TMĐT, Logistics...)"
            className="min-h-[40px] w-full rounded-input border border-border bg-bg pl-9 pr-3 text-xs text-ink placeholder:text-muted focus:border-primary focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Lọc theo độ khó"
            value={difficulty}
            onChange={(e) => {
              setDifficulty(e.target.value);
              setPage(1);
            }}
            className="min-h-[40px] rounded-input border border-border bg-bg px-3 text-xs text-ink focus:border-primary focus:outline-none"
          >
            {DIFFICULTY_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>

          <Button
            variant="secondary"
            size="sm"
            disabled={filteredSets.length === 0 || startingKey !== null}
            onClick={startRandomTimed}
          >
            <Shuffle className="h-3.5 w-3.5" />
            <span>Thi ngẫu nhiên (Timed)</span>
          </Button>
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-muted">
        <span>
          Hiển thị <strong className="text-ink">{pageSets.length}</strong> /{' '}
          <strong className="text-ink">{filteredSets.length}</strong> bộ đề phù hợp
        </span>
        <span>
          Trang {safePage} / {totalPages}
        </span>
      </div>

      {/* Question Sets Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {pageSets.map((qs) => (
          <Panel key={qs.id} className="flex flex-col justify-between p-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Badge tone="primary">{qs.category.toUpperCase()}</Badge>
                  <Badge tone="neutral">
                    {qs.difficulty === 'foundation'
                      ? 'Nền tảng'
                      : qs.difficulty === 'advanced'
                        ? 'Nâng cao'
                        : 'Cốt lõi'}
                  </Badge>
                </div>
                <span className="text-xs text-muted">
                  {qs.question_count} câu · {Math.round(qs.time_limit_seconds / 60)} phút
                </span>
              </div>
              <h2 className="text-base font-semibold text-ink">{qs.title}</h2>
              <p className="text-xs leading-relaxed text-muted">{qs.description}</p>
              <p className="text-[11px] text-muted">{qs.provenance_label}</p>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-3.5">
              <Button
                variant="primary"
                size="sm"
                data-testid={`start-timed-${qs.slug}`}
                disabled={startingKey !== null}
                onClick={() => startAttempt(qs.id, 'timed')}
              >
                <Clock className="h-3.5 w-3.5" />
                <span>
                  {startingKey === `${qs.id}:timed` ? 'Đang mở đề...' : 'Thi bấm giờ (Timed)'}
                </span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                data-testid={`start-practice-${qs.slug}`}
                disabled={startingKey !== null}
                onClick={() => startAttempt(qs.id, 'practice')}
              >
                <Play className="h-3.5 w-3.5" />
                <span>Luyện tập tự do</span>
              </Button>
            </div>
          </Panel>
        ))}
      </div>

      {totalPages > 1 ? (
        <div className="flex items-center justify-between border-t border-border pt-4">
          <Button
            variant="secondary"
            size="sm"
            disabled={safePage <= 1}
            onClick={() => {
              setPage((p) => Math.max(1, p - 1));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Trang trước</span>
          </Button>
          <span className="text-xs font-medium text-muted">
            Trang {safePage} / {totalPages}
          </span>
          <Button
            variant="secondary"
            size="sm"
            disabled={safePage >= totalPages}
            onClick={() => {
              setPage((p) => Math.min(totalPages, p + 1));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            <span>Trang sau</span>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      ) : null}

      {/* Personal Attempt History */}
      <Panel className="p-5">
        <h2 className="text-sm font-semibold text-ink">Lịch sử làm bài của riêng bạn</h2>
        <p className="mt-0.5 text-xs text-muted">
          Chỉ hiển thị kết quả thực tế của bạn; không suy diễn phân vị (percentile) khi chưa có tập
          dữ liệu chuẩn hóa.
        </p>

        {data.attempts.length === 0 ? (
          <p className="mt-4 text-xs text-muted">
            Bạn chưa bắt đầu lượt làm bài nào. Hãy chọn một đề Numerical hoặc Verbal ở trên.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border text-muted">
                <tr>
                  <th className="pb-2 pr-3 font-medium">Đề bài</th>
                  <th className="pb-2 pr-3 font-medium">Chế độ</th>
                  <th className="pb-2 pr-3 font-medium">Kết quả</th>
                  <th className="pb-2 pr-3 font-medium">Ngày làm</th>
                  <th className="pb-2 text-right font-medium">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.attempts.map((att) => (
                  <tr key={att.id}>
                    <td className="py-2.5 pr-3 font-medium text-ink">{att.title}</td>
                    <td className="py-2.5 pr-3 text-muted">
                      {att.mode === 'timed' ? 'Bấm giờ' : 'Luyện tập'}
                    </td>
                    <td className="py-2.5 pr-3">
                      {att.status === 'submitted' ? (
                        <Badge tone="success">
                          {att.score_correct}/{att.score_total} ({Math.round(Number(att.accuracy_pct ?? 0))}%)
                        </Badge>
                      ) : (
                        <Badge tone="warning">Đang làm dở</Badge>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 text-muted">{formatDateVi(att.started_at)}</td>
                    <td className="py-2.5 text-right">
                      <Link
                        href={`/aptitude/${att.id}`}
                        prefetch={false}
                        className="font-medium text-primary hover:underline"
                      >
                        {att.status === 'submitted' ? 'Xem giải thích' : 'Làm tiếp'}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
