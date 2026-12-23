'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Bookmark, ChevronLeft, ChevronRight, ExternalLink, FileText, Search } from 'lucide-react';
import { folioQueryKeys } from '@folio/data';
import { Badge, Button, EmptyState, PageHeader, Panel } from '@/components/ui';
import { VisualLab } from '@/components/visual-lab';

interface LibraryDoc {
  id: string;
  slug: string | null;
  title: string;
  summary: string;
  category: string;
  round_number: number;
  company_tag: string | null;
  difficulty: string;
  page_count: number | null;
  is_scanned_notice: boolean;
  rights_status: string;
  visibility: string;
  external_drive_url: string | null;
  current_page: number;
  percent_complete: string;
  bookmarked: boolean;
}

const PAGE_SIZE = 20;

export function LibraryClient({ userId }: { userId: string }) {
  const [activeTab, setActiveTab] = useState<'docs' | 'visuals'>('docs');
  const [query, setQuery] = useState('');
  const [round, setRound] = useState('all');
  const [difficulty, setDifficulty] = useState('all');
  const [category, setCategory] = useState('all');
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery<{ documents: LibraryDoc[] }>({
    queryKey: folioQueryKeys.library(userId, {
      query,
      round,
      difficulty,
      bookmarked: bookmarkedOnly ? '1' : '0',
    }),
    queryFn: async () => {
      const params = new URLSearchParams();
      if (query.trim()) params.set('q', query.trim());
      if (round !== 'all') params.set('round', round);
      if (difficulty !== 'all') params.set('difficulty', difficulty);
      if (bookmarkedOnly) params.set('bookmarked', '1');
      const res = await fetch(`/api/library?${params.toString()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error('LIBRARY_LOAD_FAILED');
      return res.json();
    },
  });

  const allDocs = data?.documents ?? [];

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const d of allDocs) {
      if (d.category) set.add(d.category);
    }
    return Array.from(set);
  }, [allDocs]);

  const filteredDocs = useMemo(() => {
    if (category === 'all') return allDocs;
    return allDocs.filter((d) => d.category === category);
  }, [allDocs, category]);

  const totalPagesCount = useMemo(
    () => filteredDocs.reduce((sum, d) => sum + (d.page_count ?? 1), 0),
    [filteredDocs]
  );

  const totalPaginationPages = Math.max(1, Math.ceil(filteredDocs.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPaginationPages);
  const docs = useMemo(
    () => filteredDocs.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredDocs, safePage]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Học liệu đã duyệt quyền"
        title="Thư viện ôn tập Management Trainee"
        description={`Kho ${allDocs.length} tài liệu chuyên khảo (${totalPagesCount.toLocaleString('vi-VN')} trang đọc) phủ đủ 22 tập đoàn và 4 vòng tuyển dụng, kết hợp Phòng Trực quan 3D, Biểu đồ động & 30 Công thức cốt lõi.`}
        actions={
          <div className="inline-flex flex-wrap rounded-input border border-border bg-surface p-1">
            <button
              type="button"
              onClick={() => setActiveTab('docs')}
              className={`min-h-[36px] rounded px-3 text-xs font-medium ${
                activeTab === 'docs' ? 'bg-primary text-primary-fg' : 'text-muted hover:text-ink'
              }`}
            >
              Tài liệu ({allDocs.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('visuals')}
              className={`min-h-[36px] rounded px-3 text-xs font-medium ${
                activeTab === 'visuals'
                  ? 'bg-primary text-primary-fg'
                  : 'text-muted hover:text-ink'
              }`}
            >
              Mô hình 3D, Biểu đồ &amp; Công thức
            </button>
          </div>
        }
      />

      {activeTab === 'visuals' ? (
        <VisualLab />
      ) : (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Filter Sidebar (3 cols on Desktop) */}
        <aside className="space-y-4 lg:col-span-3">
          <Panel className="space-y-4 p-4">
            <div>
              <label htmlFor="lib-search" className="block text-xs font-medium text-ink">
                Tìm kiếm học liệu
              </label>
              <div className="relative mt-1">
                <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted" />
                <input
                  id="lib-search"
                  data-testid="library-search-input"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Ví dụ: Unilever, MECE, numerical..."
                  className="min-h-[40px] w-full rounded-input border border-border bg-surface pl-9 pr-3 text-sm text-ink"
                />
              </div>
            </div>

            <div>
              <span className="block text-xs font-medium text-ink">Lọc theo vòng ứng tuyển</span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {[
                  { id: 'all', label: 'Tất cả' },
                  { id: '1', label: 'Vòng 1' },
                  { id: '2', label: 'Vòng 2' },
                  { id: '3', label: 'Vòng 3' },
                  { id: '4', label: 'Vòng 4' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setRound(opt.id);
                      setCategory('all');
                      setPage(1);
                    }}
                    className={`min-h-[34px] rounded-input border px-2.5 text-xs font-medium transition-colors ${
                      round === opt.id
                        ? 'border-primary bg-accent text-ink'
                        : 'border-border bg-surface text-muted hover:bg-subtle'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="lib-category" className="block text-xs font-medium text-ink">
                Chuyên mục
              </label>
              <select
                id="lib-category"
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setPage(1);
                }}
                className="mt-1 min-h-[38px] w-full rounded-input border border-border bg-surface px-2.5 text-xs text-ink"
              >
                <option value="all">Tất cả chuyên mục ({allDocs.length})</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="lib-difficulty" className="block text-xs font-medium text-ink">
                Mức độ
              </label>
              <select
                id="lib-difficulty"
                value={difficulty}
                onChange={(e) => {
                  setDifficulty(e.target.value);
                  setPage(1);
                }}
                className="mt-1 min-h-[38px] w-full rounded-input border border-border bg-surface px-2.5 text-xs text-ink"
              >
                <option value="all">Mọi mức độ</option>
                <option value="foundation">Nền tảng (Foundation)</option>
                <option value="core">Trọng tâm (Core)</option>
                <option value="advanced">Chuyên sâu (Advanced)</option>
              </select>
            </div>

            <label className="flex cursor-pointer items-center gap-2 pt-1 text-xs font-medium text-ink">
              <input
                type="checkbox"
                checked={bookmarkedOnly}
                onChange={(e) => {
                  setBookmarkedOnly(e.target.checked);
                  setPage(1);
                }}
                className="h-4 w-4 accent-[#3B5D46]"
              />
              <span>Chỉ hiện tài liệu đã đánh dấu (Bookmark)</span>
            </label>
          </Panel>
        </aside>

        {/* Document List / Table (9 cols on Desktop) */}
        <div className="space-y-4 lg:col-span-9">
          {!isLoading && filteredDocs.length > 0 ? (
            <div className="flex items-center justify-between text-xs text-muted">
              <span>
                Hiển thị <strong className="text-ink">{docs.length}</strong> /{' '}
                <strong className="text-ink">{filteredDocs.length}</strong> tài liệu (
                {totalPagesCount.toLocaleString('vi-VN')} trang)
              </span>
              <span>
                Trang {safePage} / {totalPaginationPages}
              </span>
            </div>
          ) : null}

          {isLoading ? (
            <div className="h-64 animate-pulse rounded-panel bg-subtle" />
          ) : docs.length === 0 ? (
            <EmptyState
              title="Không tìm thấy học liệu khớp bộ lọc"
              description="Hãy thử bỏ dấu từ khóa hoặc đặt lại bộ lọc vòng tuyển dụng."
            />
          ) : (
            <Panel className="divide-y divide-border overflow-hidden">
              {docs.map((doc) => {
                const pct = Math.round(Number(doc.percent_complete || '0'));
                return (
                  <article
                    key={doc.id}
                    className="flex flex-col justify-between gap-3 p-4 transition-colors hover:bg-subtle/50 sm:flex-row sm:items-center sm:p-5"
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone="primary">Vòng {doc.round_number}</Badge>
                        <Badge tone="neutral">{doc.category}</Badge>
                        {doc.rights_status === 'authored_original' ? (
                          <Badge tone="success">Biên soạn nguyên bản</Badge>
                        ) : (
                          <Badge tone="warning">Metadata / Giữ quyền nguồn Drive</Badge>
                        )}
                        {doc.bookmarked ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-primary">
                            <Bookmark className="h-3.5 w-3.5 fill-current" /> Đã lưu
                          </span>
                        ) : null}
                      </div>

                      <h2 className="text-base font-semibold leading-snug text-ink">
                        <Link
                          href={`/library/${doc.id}`}
                          prefetch={false}
                          className="hover:underline"
                        >
                          {doc.title}
                        </Link>
                      </h2>
                      <p className="text-xs leading-relaxed text-muted">{doc.summary}</p>
                    </div>

                    <div className="flex shrink-0 items-center justify-between gap-4 sm:flex-col sm:items-end">
                      <div className="text-right text-xs text-muted">
                        <span>{doc.page_count ?? 1} trang</span>
                        {pct > 0 ? (
                          <span className="ml-2 font-medium text-primary">· Đã đọc {pct}%</span>
                        ) : null}
                      </div>

                      <div className="flex items-center gap-2">
                        {doc.external_drive_url ? (
                          <a
                            href={doc.external_drive_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-input border border-border bg-surface px-3 text-xs font-medium text-ink hover:bg-subtle"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            <span>Mở nguồn Drive</span>
                          </a>
                        ) : null}
                        <Link
                          href={`/library/${doc.id}`}
                          prefetch={false}
                          data-testid={`open-doc-${doc.slug ?? doc.id}`}
                          className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-input bg-primary px-3.5 text-xs font-medium text-primary-fg hover:bg-primary-hover sm:min-h-[38px]"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          <span>
                            {pct > 0 && pct < 100
                              ? `Đọc tiếp (Tr.${doc.current_page})`
                              : 'Đọc tài liệu'}
                          </span>
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </Panel>
          )}

          {totalPaginationPages > 1 ? (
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
                Trang {safePage} / {totalPaginationPages}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={safePage >= totalPaginationPages}
                onClick={() => {
                  setPage((p) => Math.min(totalPaginationPages, p + 1));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              >
                <span>Trang sau</span>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          ) : null}
        </div>
      </div>
      )}
    </div>
  );
}
