'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Bookmark, ChevronLeft, ChevronRight, Highlighter, Trash2 } from 'lucide-react';
import { folioQueryKeys } from '@folio/data';
import { Badge, Button, EmptyState, FormattedMarkdown, Panel } from '@/components/ui';

interface SectionPage {
  page: number;
  label: string;
  heading: string;
  body: string;
}

interface ReaderPayload {
  document: {
    id: string;
    title: string;
    summary: string;
    category: string;
    round_number: number;
    rights_status: string;
    page_count: number | null;
    is_scanned_notice: boolean;
    external_drive_url: string | null;
    sections: SectionPage[];
  };
  progress: {
    current_page: number;
    total_pages: number;
    percent_complete: string;
    bookmarked: boolean;
  };
  highlights: Array<{
    id: string;
    page_locator: number;
    original_page_label: string | null;
    quote_text: string;
    annotation_note: string;
  }>;
  notes: Array<{
    id: string;
    title: string;
    content_md: string;
    version: number;
  }>;
}

export function ReaderClient({
  userId,
  documentId,
}: {
  userId: string;
  documentId: string;
}) {
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useQuery<ReaderPayload>({
    queryKey: folioQueryKeys.document(userId, documentId),
    queryFn: async () => {
      const res = await fetch(`/api/library/${documentId}`, { cache: 'no-store' });
      if (!res.ok) throw new Error('DOC_NOT_FOUND');
      return res.json();
    },
  });

  const [currentPage, setCurrentPage] = useState(1);
  const [quoteText, setQuoteText] = useState('');
  const [annotationNote, setAnnotationNote] = useState('');
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  useEffect(() => {
    if (data?.progress?.current_page) {
      setCurrentPage(data.progress.current_page);
    }
  }, [data?.progress?.current_page]);

  const progressMutation = useMutation({
    mutationFn: async (next: { page: number; total: number; bookmarked?: boolean; sectionTitle?: string }) => {
      const res = await fetch(`/api/library/${documentId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_progress',
          currentPage: next.page,
          totalPages: next.total,
          bookmarked: next.bookmarked,
          lastSectionTitle: next.sectionTitle,
        }),
      });
      if (!res.ok) throw new Error('SAVE_PROGRESS_FAILED');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: folioQueryKeys.document(userId, documentId) });
      queryClient.invalidateQueries({ queryKey: folioQueryKeys.today(userId) });
      queryClient.invalidateQueries({ queryKey: ['folio', userId, 'library'] });
    },
  });

  const highlightMutation = useMutation({
    mutationFn: async () => {
      const section = data?.document.sections[currentPage - 1];
      const res = await fetch(`/api/library/${documentId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'add_highlight',
          pageLocator: currentPage,
          originalPageLabel: section?.label ?? `Trang ${currentPage}`,
          quoteText,
          annotationNote,
          colorToken: 'sage',
        }),
      });
      if (!res.ok) throw new Error('HIGHLIGHT_FAILED');
      return res.json();
    },
    onSuccess: () => {
      setQuoteText('');
      setAnnotationNote('');
      queryClient.invalidateQueries({ queryKey: folioQueryKeys.document(userId, documentId) });
    },
  });

  const deleteHighlight = useMutation({
    mutationFn: async (highlightId: string) => {
      await fetch(`/api/library/${documentId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete_highlight', highlightId }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: folioQueryKeys.document(userId, documentId) });
    },
  });

  if (isLoading) {
    return <div className="h-96 animate-pulse rounded-panel bg-subtle" />;
  }

  if (error || !data) {
    return (
      <EmptyState
        title="Không tìm thấy học liệu hoặc bạn chưa có quyền truy cập"
        description="Quay lại thư viện để chọn các tài liệu đã được phê duyệt cho thành viên."
      />
    );
  }

  const sections = data.document.sections?.length
    ? data.document.sections
    : [
        {
          page: 1,
          label: 'Trang 1',
          heading: data.document.title,
          body: data.document.summary,
        },
      ];
  const totalPages = sections.length;
  const safePage = Math.min(totalPages, Math.max(1, currentPage));
  const currentSection = sections[safePage - 1]!;

  const goToPage = (page: number) => {
    const clamped = Math.min(totalPages, Math.max(1, page));
    setCurrentPage(clamped);
    progressMutation.mutate({
      page: clamped,
      total: totalPages,
      sectionTitle: sections[clamped - 1]?.heading,
    });
  };

  return (
    <div className="space-y-4">
      {/* Compact Reader Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <Link
            href="/library"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-input border border-border bg-surface px-3 text-xs font-medium text-ink hover:bg-subtle"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Thư viện</span>
          </Link>
          <span className="truncate text-sm font-semibold text-ink">{data.document.title}</span>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant={data.progress.bookmarked ? 'primary' : 'secondary'}
            size="sm"
            data-testid="reader-bookmark-btn"
            onClick={() =>
              progressMutation.mutate({
                page: safePage,
                total: totalPages,
                bookmarked: !data.progress.bookmarked,
                sectionTitle: currentSection.heading,
              })
            }
          >
            <Bookmark className="h-3.5 w-3.5" />
            <span>{data.progress.bookmarked ? 'Đã đánh dấu' : 'Đánh dấu'}</span>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            className="lg:hidden"
            onClick={() => setMobileSheetOpen((v) => !v)}
          >
            <Highlighter className="h-3.5 w-3.5" />
            <span>Mục lục & Ghi chú ({data.highlights.length})</span>
          </Button>
        </div>
      </div>

      {/* Split Reader Layout: Reading Pane (8 cols) + TOC & Private Annotations Panel (4 cols) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Panel className="p-5 sm:p-8 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3 text-xs text-muted">
            <span>{currentSection.label}</span>
            <span>
              Trang vật lý {safePage} / {totalPages}
            </span>
          </div>

          <article className="folio-reader-prose mt-6 space-y-4 text-ink">
            <h1 className="font-sans text-xl font-semibold leading-snug text-ink sm:text-2xl">
              {currentSection.heading}
            </h1>
            <FormattedMarkdown text={currentSection.body} className="text-ink" />
          </article>

          {/* Bottom Page Scrubber */}
          <div className="mt-8 flex items-center justify-between border-t border-border pt-4">
            <Button
              variant="secondary"
              size="sm"
              disabled={safePage <= 1}
              onClick={() => goToPage(safePage - 1)}
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Trang trước</span>
            </Button>

            <span className="text-xs font-medium text-muted">
              Trang {safePage} / {totalPages}
            </span>

            <Button
              variant="primary"
              size="sm"
              data-testid="reader-next-page"
              disabled={safePage >= totalPages}
              onClick={() => goToPage(safePage + 1)}
            >
              <span>Trang tiếp</span>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </Panel>

        {/* Contextual Right Panel (Desktop always visible; Mobile toggleable) */}
        <aside
          className={`space-y-4 lg:col-span-4 ${
            mobileSheetOpen ? 'block' : 'hidden lg:block'
          }`}
        >
          {/* Table of Contents */}
          <Panel className="p-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
              Mục lục trang
            </h2>
            <ul className="mt-2.5 space-y-1">
              {sections.map((sec) => (
                <li key={sec.page}>
                  <button
                    type="button"
                    onClick={() => goToPage(sec.page)}
                    className={`flex min-h-[36px] w-full items-center justify-between rounded-input px-2.5 py-1.5 text-left text-xs transition-colors ${
                      sec.page === safePage
                        ? 'bg-accent font-semibold text-ink'
                        : 'text-muted hover:bg-subtle hover:text-ink'
                    }`}
                  >
                    <span className="truncate">{sec.label}</span>
                    <span>Tr.{sec.page}</span>
                  </button>
                </li>
              ))}
            </ul>
          </Panel>

          {/* Private Highlight & Page Locator Creator */}
          <Panel className="p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
                Highlight & Ghi chú riêng
              </h2>
              <Badge tone="neutral">Riêng tư</Badge>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (quoteText.trim().length < 2) return;
                highlightMutation.mutate();
              }}
              className="mt-3 space-y-2.5"
            >
              <div>
                <label htmlFor="hl-quote" className="block text-xs font-medium text-ink">
                  Ý chính lưu từ Trang {safePage}
                </label>
                <textarea
                  id="hl-quote"
                  rows={2}
                  value={quoteText}
                  onChange={(e) => setQuoteText(e.target.value)}
                  placeholder="Dán hoặc tóm tắt đoạn cần nhớ..."
                  className="mt-1 w-full rounded-input border border-border bg-surface p-2 text-xs text-ink"
                />
              </div>
              <div>
                <label htmlFor="hl-note" className="block text-xs font-medium text-ink">
                  Nhận xét / Liên hệ bản thân
                </label>
                <input
                  id="hl-note"
                  value={annotationNote}
                  onChange={(e) => setAnnotationNote(e.target.value)}
                  placeholder="Áp dụng vào vòng thi nào..."
                  className="mt-1 min-h-[36px] w-full rounded-input border border-border bg-surface px-2.5 text-xs text-ink"
                />
              </div>
              <Button
                type="submit"
                size="sm"
                data-testid="save-highlight-btn"
                disabled={highlightMutation.isPending || quoteText.trim().length < 2}
              >
                Lưu vào Trang {safePage}
              </Button>
            </form>

            {data.highlights.length > 0 ? (
              <ul className="mt-4 divide-y divide-border border-t border-border pt-2">
                {data.highlights.map((hl) => (
                  <li key={hl.id} className="py-2.5 text-xs">
                    <div className="flex items-center justify-between text-[11px] text-muted">
                      <button
                        type="button"
                        onClick={() => goToPage(hl.page_locator)}
                        className="font-medium text-primary hover:underline"
                      >
                        {hl.original_page_label ?? `Trang ${hl.page_locator}`}
                      </button>
                      <button
                        type="button"
                        aria-label="Xóa highlight"
                        onClick={() => deleteHighlight.mutate(hl.id)}
                        className="text-muted hover:text-danger"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="mt-1 border-l-2 border-primary pl-2 font-medium text-ink">
                      {hl.quote_text}
                    </p>
                    {hl.annotation_note ? (
                      <p className="mt-1 text-muted">{hl.annotation_note}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </Panel>
        </aside>
      </div>
    </div>
  );
}
