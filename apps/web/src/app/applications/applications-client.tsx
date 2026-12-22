'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, Pin, Search } from 'lucide-react';
import { folioQueryKeys } from '@folio/data';
import { Badge, Button, PageHeader, Panel, VerificationBadge } from '@/components/ui';

interface ProgramRow {
  id: string;
  program_key: string;
  program_name: string;
  cohort: string;
  market: string;
  industry: string;
  program_type: string;
  original_open_text: string | null;
  original_deadline_text: string | null;
  original_status_text: string | null;
  start_text: string | null;
  gpa_requirement: string | null;
  functions_tracks: string | null;
  eligibility_notes: string | null;
  official_portal_url: string | null;
  source_reviewed_at: string | null;
  verification_status: string;
  company_name: string;
}

interface UserAppRow {
  id: string;
  program_id: string;
  status: string;
  priority: 'high' | 'medium' | 'low';
  target_track: string | null;
  personal_deadline: string | null;
  private_note: string;
}

const APP_STATUS_LABELS: Record<string, string> = {
  pinned: 'Đã ghim',
  interested: 'Quan tâm',
  preparing: 'Đang chuẩn bị CV',
  applied: 'Đã nộp đơn',
  assessment: 'Online Assessment',
  interview: 'Phỏng vấn',
  assessment_centre: 'Assessment Centre',
  offer: 'Nhận Offer',
  rejected: 'Dừng vòng',
  withdrawn: 'Rút hồ sơ',
};

export function ApplicationsClient({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const [query, setQuery] = useState('');
  const [market, setMarket] = useState('all');
  const [onlyTracked, setOnlyTracked] = useState(false);
  const [activeProgram, setActiveProgram] = useState<ProgramRow | null>(null);

  const [editStatus, setEditStatus] = useState('preparing');
  const [editPriority, setEditPriority] = useState<'high' | 'medium' | 'low'>('high');
  const [editDeadline, setEditDeadline] = useState('');
  const [editNote, setEditNote] = useState('');

  const { data, isLoading } = useQuery<{
    programs: ProgramRow[];
    applications: UserAppRow[];
  }>({
    queryKey: [...folioQueryKeys.applications(userId), query, market],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (query.trim()) params.set('q', query.trim());
      if (market !== 'all') params.set('market', market);
      const res = await fetch(`/api/applications?${params.toString()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error('APPS_LOAD_FAILED');
      return res.json();
    },
  });

  const upsertApp = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const res = await fetch('/api/applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('APP_SAVE_FAILED');
      return res.json();
    },
    onSuccess: () => {
      setActiveProgram(null);
      queryClient.invalidateQueries({ queryKey: folioQueryKeys.applications(userId) });
      queryClient.invalidateQueries({ queryKey: folioQueryKeys.today(userId) });
    },
  });

  const appByProgram = new Map(
    (data?.applications ?? []).map((a) => [a.program_id, a])
  );

  const programs = (data?.programs ?? []).filter(
    (p) => !onlyTracked || appByProgram.has(p.id)
  );

  const openEditor = (prog: ProgramRow) => {
    const existing = appByProgram.get(prog.id);
    setActiveProgram(prog);
    setEditStatus(existing?.status ?? 'preparing');
    setEditPriority(existing?.priority ?? 'high');
    setEditDeadline(existing?.personal_deadline ?? '');
    setEditNote(existing?.private_note ?? '');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Danh mục 22 tập đoàn · 30 chương trình đã đối chiếu nguồn"
        title="Theo dõi kỳ tuyển Management Trainee"
        description="Nguồn dữ liệu được trích xuất từ bảng tổng hợp rà soát ngày 27/11/2026 (múi giờ Asia/Ho_Chi_Minh, đã loại bỏ hoàn toàn cột kế hoạch riêng của chủ tệp). Hệ thống không hiển thị 'đang mở realtime' khi chưa đối chiếu lại cổng tuyển dụng chính thức."
      />

      {/* Filter Bar */}
      <Panel className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm theo tập đoàn, chương trình, ngành (Unilever, Suntory, FMCG, Banking...)"
            aria-label="Tìm chương trình Management Trainee"
            className="min-h-[40px] w-full rounded-input border border-border bg-surface pl-9 pr-3 text-sm text-ink"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {['all', 'Việt Nam', 'Quốc tế'].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMarket(m)}
              className={`min-h-[38px] rounded-input border px-3 text-xs font-medium ${
                market === m
                  ? 'border-primary bg-accent text-ink'
                  : 'border-border bg-surface text-muted hover:bg-subtle'
              }`}
            >
              {m === 'all' ? 'Mọi thị trường' : m}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setOnlyTracked((v) => !v)}
            className={`min-h-[38px] rounded-input border px-3 text-xs font-medium ${
              onlyTracked
                ? 'border-primary bg-primary text-primary-fg'
                : 'border-border bg-surface text-ink hover:bg-subtle'
            }`}
          >
            Đang theo dõi ({data?.applications.length ?? 0})
          </button>
        </div>
      </Panel>

      {/* Editor Modal / Inline Drawer when a program is selected */}
      {activeProgram ? (
        <Panel className="border-primary p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-ink">
                Cập nhật tiến độ riêng: {activeProgram.company_name} — {activeProgram.program_name}
              </h2>
              <p className="mt-0.5 text-xs text-muted">
                Dữ liệu trạng thái, hạn cá nhân và ghi chú chỉ hiển thị với tài khoản của bạn. Folio
                MT không tự động nộp đơn hay lưu mật khẩu cổng tuyển dụng.
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setActiveProgram(null)}>
              Đóng
            </Button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              upsertApp.mutate({
                programId: activeProgram.id,
                status: editStatus,
                priority: editPriority,
                personalDeadline: editDeadline || null,
                privateNote: editNote,
              });
            }}
            className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3"
          >
            <div>
              <label htmlFor="app-status" className="block text-xs font-medium text-ink">
                Trạng thái hồ sơ cá nhân
              </label>
              <select
                id="app-status"
                data-testid="app-status-select"
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded-input border border-border bg-surface px-3 text-xs text-ink"
              >
                {Object.entries(APP_STATUS_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="app-priority" className="block text-xs font-medium text-ink">
                Mức ưu tiên
              </label>
              <select
                id="app-priority"
                value={editPriority}
                onChange={(e) => setEditPriority(e.target.value as 'high' | 'medium' | 'low')}
                className="mt-1 min-h-[40px] w-full rounded-input border border-border bg-surface px-3 text-xs text-ink"
              >
                <option value="high">Cao (Ưu tiên số 1)</option>
                <option value="medium">Trung bình</option>
                <option value="low">Dự phòng</option>
              </select>
            </div>

            <div>
              <label htmlFor="app-deadline" className="block text-xs font-medium text-ink">
                Mốc hạn chuẩn bị cá nhân
              </label>
              <input
                id="app-deadline"
                type="date"
                value={editDeadline}
                onChange={(e) => setEditDeadline(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded-input border border-border bg-surface px-3 text-xs text-ink"
              />
            </div>

            <div className="sm:col-span-3">
              <label htmlFor="app-note" className="block text-xs font-medium text-ink">
                Ghi chú riêng (Phòng ban ứng tuyển, người giới thiệu, lưu ý đề test...)
              </label>
              <textarea
                id="app-note"
                rows={2}
                value={editNote}
                onChange={(e) => setEditNote(e.target.value)}
                className="mt-1 w-full rounded-input border border-border bg-surface p-2.5 text-xs text-ink"
              />
            </div>

            <div className="flex items-center justify-end gap-2 sm:col-span-3">
              <Button
                type="submit"
                size="sm"
                data-testid="save-application-btn"
                disabled={upsertApp.isPending}
              >
                Lưu trạng thái riêng
              </Button>
            </div>
          </form>
        </Panel>
      ) : null}

      {isLoading ? (
        <div className="h-80 animate-pulse rounded-panel bg-subtle" />
      ) : (
        <>
          {/* Desktop Structured Table (>= 1024px) */}
          <Panel className="hidden overflow-hidden lg:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border bg-subtle text-muted">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Tập đoàn & Chương trình</th>
                    <th className="px-3 py-3 font-semibold">Thị trường / Ngành</th>
                    <th className="px-3 py-3 font-semibold">Hạn ghi nhận & Xác minh</th>
                    <th className="px-3 py-3 font-semibold">Tiến độ của bạn</th>
                    <th className="px-4 py-3 text-right font-semibold">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {programs.map((prog) => {
                    const userApp = appByProgram.get(prog.id);
                    return (
                      <tr key={prog.id} className="hover:bg-subtle/40">
                        <td className="max-w-xs px-4 py-3.5">
                          <div className="font-semibold text-ink">{prog.company_name}</div>
                          <div className="mt-0.5 text-ink">{prog.program_name}</div>
                          {prog.functions_tracks ? (
                            <div className="mt-1 line-clamp-1 text-[11px] text-muted" title={prog.functions_tracks}>
                              Tracks: {prog.functions_tracks}
                            </div>
                          ) : null}
                        </td>
                        <td className="px-3 py-3.5 text-muted">
                          <div className="font-medium text-ink">{prog.market}</div>
                          <div>{prog.industry} · Kỳ {prog.cohort}</div>
                        </td>
                        <td className="px-3 py-3.5">
                          <div className="mb-1 text-ink">
                            Hạn nguồn ghi: <strong>{prog.original_deadline_text || 'Chưa xác minh'}</strong>
                            {prog.original_status_text ? (
                              <span className="text-muted"> ({prog.original_status_text})</span>
                            ) : null}
                          </div>
                          <VerificationBadge
                            status={prog.verification_status}
                            reviewedAt={prog.source_reviewed_at}
                          />
                        </td>
                        <td className="px-3 py-3.5">
                          {userApp ? (
                            <Badge tone="primary">
                              {APP_STATUS_LABELS[userApp.status] ?? userApp.status}
                            </Badge>
                          ) : (
                            <span className="text-muted">Chưa ghim</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {prog.official_portal_url ? (
                              <a
                                href={prog.official_portal_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`Mở nguồn chính thức ${prog.company_name}`}
                                className="inline-flex min-h-[34px] items-center gap-1 rounded-input border border-border px-2.5 text-xs text-muted hover:bg-subtle hover:text-ink"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                                <span>Cổng</span>
                              </a>
                            ) : null}
                            <Button
                              variant={userApp ? 'secondary' : 'primary'}
                              size="sm"
                              data-testid={`track-program-${prog.company_name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                              onClick={() => openEditor(prog)}
                            >
                              <Pin className="h-3.5 w-3.5" />
                              <span>{userApp ? 'Cập nhật' : 'Theo dõi'}</span>
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>

          {/* Mobile & Tablet List Cards (< 1024px) */}
          <div className="space-y-3 lg:hidden">
            {programs.map((prog) => {
              const userApp = appByProgram.get(prog.id);
              return (
                <Panel key={prog.id} className="space-y-2.5 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                        {prog.company_name} · {prog.market}
                      </p>
                      <h3 className="mt-0.5 text-sm font-semibold text-ink">{prog.program_name}</h3>
                    </div>
                    {userApp ? (
                      <Badge tone="primary">
                        {APP_STATUS_LABELS[userApp.status] ?? userApp.status}
                      </Badge>
                    ) : null}
                  </div>

                  <p className="text-xs text-muted">
                    Ngành: {prog.industry} · Hạn nguồn ghi:{' '}
                    <strong className="text-ink">
                      {prog.original_deadline_text || 'Chưa xác minh'}
                    </strong>
                  </p>

                  <VerificationBadge
                    status={prog.verification_status}
                    reviewedAt={prog.source_reviewed_at}
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5">
                    {prog.official_portal_url ? (
                      <a
                        href={prog.official_portal_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[38px] items-center gap-1 text-xs font-medium text-primary hover:underline"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>Cổng chính thức</span>
                      </a>
                    ) : (
                      <span className="text-xs text-muted">Chưa có link cổng</span>
                    )}
                    <Button variant="secondary" size="sm" onClick={() => openEditor(prog)}>
                      {userApp ? 'Cập nhật trạng thái' : 'Ghim theo dõi'}
                    </Button>
                  </div>
                </Panel>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
