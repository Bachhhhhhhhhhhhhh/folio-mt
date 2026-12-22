'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, Save } from 'lucide-react';
import { folioQueryKeys } from '@folio/data';
import { Badge, Button, EmptyState, FormattedMarkdown, Panel } from '@/components/ui';

interface CasePayload {
  caseItem: {
    id: string;
    title: string;
    category: string;
    industry: string;
    estimated_minutes: number;
    provenance_label: string;
    brief_md: string;
    exhibits: Array<{
      title: string;
      headers: string[];
      rows: string[][];
    }>;
    rubric_criteria: Array<{
      key: string;
      label: string;
      max: number;
      guide: string;
    }>;
  };
  attempt: {
    id: string;
    status: 'draft' | 'submitted';
    step_structure_md: string;
    step_sizing_md: string;
    step_analysis_md: string;
    step_recommendation_md: string;
    self_scores: Record<string, number>;
    reflection_note: string;
    revealed_guide: {
      sample_structure_md: string;
      key_calculations_md: string;
      sample_recommendation_md: string;
    } | null;
    updated_at: string;
  } | null;
}

export function CaseStudioClient({
  userId,
  caseId,
}: {
  userId: string;
  caseId: string;
}) {
  const queryClient = useQueryClient();
  const { data, isLoading, refetch } = useQuery<CasePayload>({
    queryKey: folioQueryKeys.caseDetail(userId, caseId),
    queryFn: async () => {
      const res = await fetch(`/api/cases/${caseId}`, { cache: 'no-store' });
      if (!res.ok) throw new Error('CASE_LOAD_FAILED');
      return res.json();
    },
  });

  const [structure, setStructure] = useState('');
  const [sizing, setSizing] = useState('');
  const [analysis, setAnalysis] = useState('');
  const [recommendation, setRecommendation] = useState('');
  const [scores, setScores] = useState<Record<string, number>>({});
  const [reflection, setReflection] = useState('');
  const [saveStatus, setSaveStatus] = useState<string>('Riêng tư mặc định');
  const [submittingFinal, setSubmittingFinal] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const hydratedRef = useRef(false);

  const localDraftKey = `folio_draft:${userId}:case:${caseId}`;

  useEffect(() => {
    if (data && !hydratedRef.current) {
      if (data.attempt) {
        setStructure(data.attempt.step_structure_md ?? '');
        setSizing(data.attempt.step_sizing_md ?? '');
        setAnalysis(data.attempt.step_analysis_md ?? '');
        setRecommendation(data.attempt.step_recommendation_md ?? '');
        setScores(data.attempt.self_scores ?? {});
        setReflection(data.attempt.reflection_note ?? '');
      } else {
        try {
          const cached = window.localStorage.getItem(localDraftKey);
          if (cached) {
            const parsed = JSON.parse(cached) as Record<string, string>;
            setStructure(parsed.structure ?? '');
            setSizing(parsed.sizing ?? '');
            setAnalysis(parsed.analysis ?? '');
            setRecommendation(parsed.recommendation ?? '');
          }
        } catch {
          // Ignore storage issues
        }
      }
      hydratedRef.current = true;
    }
  }, [data, localDraftKey]);

  const saveCase = async (submitFinal: boolean) => {
    if (submitFinal) {
      setSubmittingFinal(true);
    } else {
      setSavingDraft(true);
    }
    setSaveStatus('Đang lưu...');
    try {
      try {
        window.localStorage.setItem(
          localDraftKey,
          JSON.stringify({ structure, sizing, analysis, recommendation })
        );
      } catch {
        // Ignore quota
      }

      const res = await fetch(`/api/cases/${caseId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: data?.attempt?.id,
          stepStructureMd: structure,
          stepSizingMd: sizing,
          stepAnalysisMd: analysis,
          stepRecommendationMd: recommendation,
          selfScores: scores,
          reflectionNote: reflection,
          submitFinal,
        }),
      });
      if (res.ok) {
        setSaveStatus(
          submitFinal
            ? 'Đã nộp & mở khung hướng dẫn tham chiếu'
            : `Đã lưu nháp lúc ${new Date().toLocaleTimeString('vi-VN')}`
        );
        await refetch();
        queryClient.invalidateQueries({ queryKey: folioQueryKeys.today(userId) });
        queryClient.invalidateQueries({ queryKey: folioQueryKeys.cases(userId, 'all') });
      } else {
        setSaveStatus('Đang ngoại tuyến — đã giữ bản nháp cục bộ theo tài khoản');
      }
    } catch {
      setSaveStatus('Đang ngoại tuyến — đã giữ bản nháp cục bộ theo tài khoản');
    } finally {
      if (submitFinal) {
        setSubmittingFinal(false);
      } else {
        setSavingDraft(false);
      }
    }
  };

  if (isLoading) {
    return <div className="h-96 animate-pulse rounded-panel bg-subtle" />;
  }

  if (!data) {
    return <EmptyState title="Không tìm thấy đề Case" description="Quay lại Case Lab để chọn đề." />;
  }

  const { caseItem, attempt } = data;
  const totalSelfScore = Object.values(scores).reduce((a, b) => a + b, 0);
  const maxPossibleScore = caseItem.rubric_criteria.reduce((a, c) => a + c.max, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div>
          <Link
            href="/cases"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Quay lại Case Lab
          </Link>
          <h1 className="mt-1 text-lg font-semibold text-ink sm:text-xl">{caseItem.title}</h1>
        </div>
        <div className="flex items-center gap-2">
          <span data-testid="case-save-status" className="text-xs text-muted">
            {saveStatus}
          </span>
          <Button
            variant="secondary"
            size="sm"
            data-testid="case-save-draft-btn"
            disabled={savingDraft || submittingFinal}
            onClick={() => saveCase(false)}
          >
            <Save className="h-3.5 w-3.5" />
            <span>Lưu nháp</span>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Pane: Case Brief & Quantitative Exhibits (5 cols) */}
        <div className="space-y-4 lg:col-span-5">
          <Panel className="space-y-3 p-5">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge tone="primary">{caseItem.industry}</Badge>
              <Badge tone="neutral">{caseItem.estimated_minutes} phút</Badge>
            </div>
            <p className="text-[11px] text-muted">{caseItem.provenance_label}</p>
            <FormattedMarkdown text={caseItem.brief_md} className="text-sm text-ink" />
          </Panel>

          {caseItem.exhibits.map((ex, idx) => (
            <Panel key={idx} className="overflow-hidden">
              <div className="border-b border-border bg-subtle px-4 py-2.5 text-xs font-semibold text-ink">
                {ex.title}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border bg-subtle/40 text-muted">
                    <tr>
                      {ex.headers.map((h) => (
                        <th key={h} scope="col" className="px-3 py-2 font-medium">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {ex.rows.map((row, rIdx) => (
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
            </Panel>
          ))}
        </div>

        {/* Right Pane: 4-Step Structured Editor + 5-Axis Rubric + Reference Reveal (7 cols) */}
        <div className="space-y-4 lg:col-span-7">
          <Panel className="space-y-4 p-5">
            <h2 className="text-sm font-semibold text-ink">Trình soạn bài giải 4 bước</h2>

            <div>
              <label htmlFor="case-step-1" className="block text-xs font-medium text-ink">
                Bước 1 — Cấu trúc Issue Tree, MECE & Giả thuyết trọng tâm
              </label>
              <textarea
                id="case-step-1"
                data-testid="case-step-structure"
                rows={4}
                value={structure}
                onChange={(e) => setStructure(e.target.value)}
                placeholder={`- Nhánh 1: Khách hàng & Nhu cầu\n- Nhánh 2: Kinh tế đơn vị\n- Giả thuyết ưu tiên kiểm chứng...`}
                className="mt-1 w-full rounded-input border border-border bg-surface p-3 text-sm text-ink"
              />
            </div>

            <div>
              <label htmlFor="case-step-2" className="block text-xs font-medium text-ink">
                Bước 2 — Quy mô thị trường / Giả định vận hành (Sizing & Assumptions)
              </label>
              <textarea
                id="case-step-2"
                rows={3}
                value={sizing}
                onChange={(e) => setSizing(e.target.value)}
                placeholder="Nêu rõ các giả định hợp lý và nguồn số liệu từ Exhibit..."
                className="mt-1 w-full rounded-input border border-border bg-surface p-3 text-sm text-ink"
              />
            </div>

            <div>
              <label htmlFor="case-step-3" className="block text-xs font-medium text-ink">
                Bước 3 — Tính toán định lượng (Biên lợi nhuận, Điểm hòa vốn, Đóng góp kênh)
              </label>
              <textarea
                id="case-step-3"
                data-testid="case-step-analysis"
                rows={4}
                value={analysis}
                onChange={(e) => setAnalysis(e.target.value)}
                placeholder="Trình bày rõ công thức và kết quả từng bước tính..."
                className="mt-1 w-full rounded-input border border-border bg-surface p-3 text-sm text-ink"
              />
            </div>

            <div>
              <label htmlFor="case-step-4" className="block text-xs font-medium text-ink">
                Bước 4 — Khuyến nghị điều hành (Pyramid Synthesis), Rủi ro & Bước tiếp theo
              </label>
              <textarea
                id="case-step-4"
                rows={4}
                value={recommendation}
                onChange={(e) => setRecommendation(e.target.value)}
                placeholder={`1. Quyết định đề xuất:\n2. Ba luận cứ số liệu:\n3. Rủi ro & Biện pháp giảm thiểu:`}
                className="mt-1 w-full rounded-input border border-border bg-surface p-3 text-sm text-ink"
              />
            </div>
          </Panel>

          {/* Transparent 5-Criteria Rubric Self-Assessment */}
          <Panel className="space-y-4 p-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-ink">Tự chấm theo Rubric luyện tập (5 tiêu chí)</h2>
                <p className="text-xs text-muted">
                  Điểm tự đánh giá mang tính phản tư học thuật: {totalSelfScore} / {maxPossibleScore}
                </p>
              </div>
              <Badge tone="neutral">Rubric minh bạch</Badge>
            </div>

            <div className="space-y-3">
              {caseItem.rubric_criteria.map((crit) => (
                <div key={crit.key} className="rounded-input border border-border bg-subtle/40 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-ink">{crit.label}</span>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((val) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setScores((prev) => ({ ...prev, [crit.key]: val }))}
                          className={`h-7 w-7 rounded border text-xs font-semibold ${
                            scores[crit.key] === val
                              ? 'border-primary bg-primary text-primary-fg'
                              : 'border-border bg-surface text-muted hover:bg-subtle'
                          }`}
                        >
                          {val}
                        </button>
                      ))}
                    </div>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted">{crit.guide}</p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <Button
                variant="primary"
                data-testid="case-submit-reveal-btn"
                disabled={submittingFinal}
                onClick={() => saveCase(true)}
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Hoàn tất bài giải & Đối chiếu hướng dẫn mẫu</span>
              </Button>
            </div>
          </Panel>

          {/* Revealed Reference Guide (Only unlocked on server after submission!) */}
          {attempt?.revealed_guide ? (
            <Panel className="space-y-3 border-primary/40 bg-subtle/50 p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-ink">
                  Hướng dẫn phân tích tham chiếu (Biên soạn nguyên bản)
                </h2>
                <Badge tone="success">Đã mở khóa sau khi nộp</Badge>
              </div>
              <div className="space-y-2 text-xs leading-relaxed text-ink">
                <p className="font-semibold text-primary">1. Cấu trúc gợi ý:</p>
                <FormattedMarkdown text={attempt.revealed_guide.sample_structure_md} />
                <p className="pt-2 font-semibold text-primary">2. Phép tính cốt lõi:</p>
                <FormattedMarkdown text={attempt.revealed_guide.key_calculations_md} />
                <p className="pt-2 font-semibold text-primary">3. Khuyến nghị tổng hợp:</p>
                <FormattedMarkdown text={attempt.revealed_guide.sample_recommendation_md} />
              </div>
            </Panel>
          ) : null}
        </div>
      </div>
    </div>
  );
}
