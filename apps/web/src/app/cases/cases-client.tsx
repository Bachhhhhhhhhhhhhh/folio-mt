'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import { folioQueryKeys } from '@folio/data';
import type { OriginalFrameworkCard } from '@folio/domain';
import { Badge, PageHeader, Panel } from '@/components/ui';

interface CaseRow {
  id: string;
  slug: string;
  title: string;
  category: string;
  industry: string;
  format: string;
  difficulty: string;
  estimated_minutes: number;
  provenance_label: string;
  latest_attempt_id: string | null;
  attempt_status: 'draft' | 'submitted' | null;
}

export function CasesClient({ userId }: { userId: string }) {
  const [activeTab, setActiveTab] = useState<'cases' | 'frameworks'>('cases');
  const [category, setCategory] = useState('all');

  const { data, isLoading } = useQuery<{
    categories: Array<{ id: string; labelVi: string }>;
    frameworks: OriginalFrameworkCard[];
    cases: CaseRow[];
  }>({
    queryKey: folioQueryKeys.cases(userId, category),
    queryFn: async () => {
      const res = await fetch(`/api/cases?category=${encodeURIComponent(category)}`, {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error('CASES_LOAD_FAILED');
      return res.json();
    },
  });

  if (isLoading || !data) {
    return <div className="h-72 animate-pulse rounded-panel bg-subtle" />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Vòng 4 — Assessment Centre & Business Case"
        title="Case Lab & Thư viện Framework"
        description="Phủ đủ 8 chuyên mục Case Mastery cùng mảng Supply Chain. Mọi tình huống và số liệu dưới đây là bài luyện tập giả định tự soạn, chấm theo Rubric 5 trục minh bạch."
        actions={
          <div className="inline-flex rounded-input border border-border bg-surface p-1">
            <button
              type="button"
              onClick={() => setActiveTab('cases')}
              className={`min-h-[36px] rounded px-3 text-xs font-medium ${
                activeTab === 'cases' ? 'bg-primary text-primary-fg' : 'text-muted hover:text-ink'
              }`}
            >
              Đề luyện Case ({data.cases.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('frameworks')}
              className={`min-h-[36px] rounded px-3 text-xs font-medium ${
                activeTab === 'frameworks'
                  ? 'bg-primary text-primary-fg'
                  : 'text-muted hover:text-ink'
              }`}
            >
              6 Khung Framework cốt lõi
            </button>
          </div>
        }
      />

      {activeTab === 'cases' ? (
        <>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setCategory('all')}
              className={`min-h-[36px] rounded-input border px-3 text-xs font-medium ${
                category === 'all'
                  ? 'border-primary bg-accent text-ink'
                  : 'border-border bg-surface text-muted hover:bg-subtle'
              }`}
            >
              Tất cả chuyên mục
            </button>
            {data.categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`min-h-[36px] rounded-input border px-3 text-xs font-medium ${
                  category === cat.id
                    ? 'border-primary bg-accent text-ink'
                    : 'border-border bg-surface text-muted hover:bg-subtle'
                }`}
              >
                {cat.labelVi}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {data.cases.map((c) => (
              <Panel key={c.id} className="flex flex-col justify-between p-5">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone="primary">{c.industry}</Badge>
                      <Badge tone="neutral">{c.estimated_minutes} phút</Badge>
                    </div>
                    {c.attempt_status === 'submitted' ? (
                      <Badge tone="success">Đã nộp & mở giải mẫu</Badge>
                    ) : c.attempt_status === 'draft' ? (
                      <Badge tone="warning">Đang có bản nháp</Badge>
                    ) : null}
                  </div>

                  <h2 className="text-base font-semibold leading-snug text-ink">{c.title}</h2>
                  <p className="text-[11px] text-muted">{c.provenance_label}</p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-border pt-3.5">
                  <span className="text-xs text-muted">
                    Hình thức:{' '}
                    {c.format === 'candidate_led'
                      ? 'Candidate-led'
                      : c.format === 'interviewer_led'
                        ? 'Interviewer-led'
                        : c.format === 'written_case'
                          ? 'Written Case'
                          : 'Panel / Group AC'}
                  </span>
                  <Link
                    href={`/cases/${c.id}`}
                    data-testid={`open-case-${c.slug}`}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-input bg-primary px-3.5 text-xs font-medium text-primary-fg hover:bg-primary-hover"
                  >
                    <span>{c.attempt_status ? 'Mở lại bài giải' : 'Bắt đầu giải Case'}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </Panel>
            ))}
          </div>
        </>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {data.frameworks.map((fw) => (
            <Panel key={fw.id} className="space-y-3 p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-ink">{fw.name}</h2>
                <Badge tone="neutral">Diễn giải nguyên bản</Badge>
              </div>
              <p className="text-xs leading-relaxed text-muted">
                <strong>Khi nào sử dụng:</strong> {fw.whenToUse}
              </p>
              <ul className="space-y-1.5 border-t border-border pt-3 text-xs text-ink">
                {fw.branches.map((br, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="font-semibold text-primary">•</span>
                    <span>{br}</span>
                  </li>
                ))}
              </ul>
              <p className="rounded-input bg-subtle p-3 text-xs leading-relaxed text-muted">
                {fw.hypotheticalExample}
              </p>
            </Panel>
          ))}
        </div>
      )}
    </div>
  );
}
