'use client';

import React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { folioQueryKeys } from '@folio/data';
import { formatDateVi } from '@folio/domain';
import { EmptyState, PageHeader, Panel } from '@/components/ui';

interface InsightsPayload {
  hasRealActivity: boolean;
  totalStudyMinutes: number;
  submittedQuizzesCount: number;
  submittedCasesCount: number;
  starStoriesCount: number;
  documentsStartedCount: number;
  rounds: Array<{
    roundNumber: number;
    code: string;
    titleVi: string;
    studyMinutes: number;
    progress: {
      completedItems: number;
      totalItems: number;
      percent: number;
    };
  }>;
  skillAccuracy: Array<{
    skillTag: string;
    correct: number;
    total: number;
    accuracyPct: number;
  }>;
  quizHistory: Array<{
    attemptOrder: number;
    accuracyPct: number;
    durationSeconds: number;
    submittedAt: string | null;
  }>;
}

export function InsightsClient({ userId }: { userId: string }) {
  const { data, isLoading } = useQuery<InsightsPayload>({
    queryKey: folioQueryKeys.insights(userId),
    queryFn: async () => {
      const res = await fetch('/api/insights', { cache: 'no-store' });
      if (!res.ok) throw new Error('INSIGHTS_LOAD_FAILED');
      return res.json();
    },
  });

  if (isLoading || !data) {
    return <div className="h-72 animate-pulse rounded-panel bg-subtle" />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Dữ liệu thực chứng cá nhân"
        title="Phân tích tiến độ & Độ chính xác kỹ năng"
        description="Toàn bộ chỉ số dưới đây được tính trực tiếp từ lịch sử học tập thật của riêng bạn trong cơ sở dữ liệu — không có biểu đồ minh họa giả hoặc bảng xếp hạng so sánh ngầm."
      />

      {!data.hasRealActivity ? (
        <EmptyState
          title="Chưa có đủ dữ liệu hoạt động để tổng hợp xu hướng"
          description="Khi bạn đọc một tài liệu trong Thư viện, nộp bài thi Aptitude, lưu một câu chuyện STAR hoặc hoàn tất một phiên Focus Timer, phân tích chi tiết theo 4 vòng sẽ xuất hiện tại đây."
          action={
            <Link
              href="/aptitude"
              className="inline-flex min-h-[40px] items-center rounded-input bg-primary px-4 text-xs font-medium text-primary-fg hover:bg-primary-hover"
            >
              Làm thử 1 đề Aptitude ngắn
            </Link>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Panel className="p-4">
              <p className="text-xs text-muted">Tổng thời gian thực học</p>
              <p className="mt-1 text-2xl font-semibold text-ink">{data.totalStudyMinutes} phút</p>
            </Panel>
            <Panel className="p-4">
              <p className="text-xs text-muted">Đề Aptitude đã nộp</p>
              <p className="mt-1 text-2xl font-semibold text-ink">{data.submittedQuizzesCount}</p>
            </Panel>
            <Panel className="p-4">
              <p className="text-xs text-muted">Bài giải Case hoàn tất</p>
              <p className="mt-1 text-2xl font-semibold text-ink">{data.submittedCasesCount}</p>
            </Panel>
            <Panel className="p-4">
              <p className="text-xs text-muted">Câu chuyện STAR đã chuẩn bị</p>
              <p className="mt-1 text-2xl font-semibold text-ink">{data.starStoriesCount}</p>
            </Panel>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* 4-Round Breakdown */}
            <Panel className="space-y-4 p-5 lg:col-span-6">
              <h2 className="text-sm font-semibold text-ink">Phân bổ theo 4 vòng ứng tuyển</h2>
              <div className="space-y-3">
                {data.rounds.map((r) => (
                  <div key={r.roundNumber} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-ink">{r.titleVi}</span>
                      <span className="text-muted">
                        {r.progress.percent}% · {r.studyMinutes} phút
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-subtle">
                      <div
                        className="h-full bg-primary"
                        style={{ width: `${r.progress.percent}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </Panel>

            {/* Skill Accuracy Breakdown */}
            <Panel className="space-y-4 p-5 lg:col-span-6">
              <h2 className="text-sm font-semibold text-ink">Độ chính xác Aptitude theo kỹ năng</h2>
              {data.skillAccuracy.length === 0 ? (
                <p className="text-xs text-muted">
                  Chưa có lượt nộp bài Aptitude nào để tách độ chính xác theo từng mảng kỹ năng.
                </p>
              ) : (
                <div className="space-y-3">
                  {data.skillAccuracy.map((sk) => (
                    <div key={sk.skillTag} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-ink">{sk.skillTag}</span>
                        <span className="font-semibold text-primary">
                          {sk.correct}/{sk.total} ({sk.accuracyPct}%)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-subtle">
                        <div
                          className="h-full bg-primary"
                          style={{ width: `${sk.accuracyPct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {data.quizHistory.length > 0 ? (
                <div className="border-t border-border pt-3">
                  <p className="mb-2 text-xs font-semibold text-muted">Chuỗi lượt nộp gần nhất</p>
                  <ul className="space-y-1 text-xs">
                    {data.quizHistory.slice(-5).map((q) => (
                      <li key={q.attemptOrder} className="flex justify-between text-muted">
                        <span>Lượt #{q.attemptOrder}</span>
                        <span className="font-medium text-ink">
                          {Math.round(q.accuracyPct)}% · {q.durationSeconds}s ·{' '}
                          {formatDateVi(q.submittedAt)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}
