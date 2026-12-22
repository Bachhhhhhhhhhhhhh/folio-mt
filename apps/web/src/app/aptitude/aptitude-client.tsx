'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Clock, Play } from 'lucide-react';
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

export function AptitudeClient({ userId }: { userId: string }) {
  const router = useRouter();
  const [startingKey, setStartingKey] = useState<string | null>(null);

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

  if (isLoading || !data) {
    return <div className="h-72 animate-pulse rounded-panel bg-subtle" />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Vòng 2 — Online Assessment"
        title="Luyện thi Aptitude & Situational Judgement"
        description="Toàn bộ câu hỏi là nội dung luyện tập tự soạn từ khung kỹ năng tuyển dụng (không sao chép đề thi độc quyền). Ở chế độ bấm giờ (Timed), đáp án được khóa hoàn toàn trên máy chủ cho đến khi nộp bài."
      />

      {/* Question Sets Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {data.questionSets.map((qs) => (
          <Panel key={qs.id} className="flex flex-col justify-between p-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Badge tone="primary">{qs.category.toUpperCase()}</Badge>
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
