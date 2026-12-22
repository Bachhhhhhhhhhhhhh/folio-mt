'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, KeyRound, RefreshCw } from 'lucide-react';
import { folioQueryKeys } from '@folio/data';
import { Badge, Button, PageHeader, Panel } from '@/components/ui';

interface AdminImportsPayload {
  runs: Array<{
    id: string;
    mode: string;
    discovered_count: number;
    excluded_private_count: number;
    restricted_count: number;
    pending_review_count: number;
    imported_count: number;
    duplicate_count: number;
    inaccessible_count: number;
    failed_count: number;
    created_at: string;
  }>;
  items: Array<{
    id: string;
    display_title: string;
    branch_category: string;
    byte_size: number | null;
    rights_classification: string;
    review_status: string;
    notes: string | null;
  }>;
  diskSummary: {
    counts?: Record<string, number>;
    privacy_and_security_attestation?: {
      root_a_anyone_with_link_role_detected?: string;
      root_a_security_advisory?: string;
    };
  } | null;
}

export function AdminImportsClient({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const [createdInviteCode, setCreatedInviteCode] = useState<string | null>(null);
  const [intendedEmail, setIntendedEmail] = useState('');

  const { data, isLoading } = useQuery<AdminImportsPayload>({
    queryKey: folioQueryKeys.adminImports(userId),
    queryFn: async () => {
      const res = await fetch('/api/admin/imports', { cache: 'no-store' });
      if (!res.ok) throw new Error('ADMIN_IMPORTS_FAILED');
      return res.json();
    },
  });

  const reconcileMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/admin/imports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reconcile_dry_run' }),
      });
      if (!res.ok) throw new Error('RECONCILE_FAILED');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: folioQueryKeys.adminImports(userId) });
    },
  });

  const approveMutation = useMutation({
    mutationFn: async (itemId: string) => {
      const res = await fetch('/api/admin/imports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'approve_item', itemId }),
      });
      if (!res.ok) throw new Error('APPROVE_FAILED');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: folioQueryKeys.adminImports(userId) });
      queryClient.invalidateQueries({ queryKey: ['folio', userId, 'library'] });
    },
  });

  const createCohortInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/invites', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'create',
        intendedEmail: intendedEmail.trim() || undefined,
        maxUses: 1,
        expiresInDays: 7,
      }),
    });
    const json = (await res.json()) as { rawCode?: string };
    if (res.ok && json.rawCode) {
      setCreatedInviteCode(json.rawCode);
      setIntendedEmail('');
    }
  };

  if (isLoading || !data) {
    return <div className="h-72 animate-pulse rounded-panel bg-subtle" />;
  }

  const counts = data.diskSummary?.counts ?? {};
  const advisory = data.diskSummary?.privacy_and_security_attestation;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Quản trị nguồn & Cấp quyền Cohort (Admin Only)"
        title="Đối soát Manifest Google Drive & Duyệt Catalog"
        description="Quy trình Dry-run → Phân loại bản quyền/riêng tư → Phê duyệt metadata giữ quyền gốc → Đối soát idempotent (bảo toàn 100% tiến độ đọc của thành viên)."
        actions={
          <Button
            variant="secondary"
            size="sm"
            disabled={reconcileMutation.isPending}
            onClick={() => reconcileMutation.mutate()}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Chạy đối soát (Reconcile)</span>
          </Button>
        }
      />

      {/* Drive Sharing Security Advisory discovered during read-only inspection */}
      {advisory?.root_a_anyone_with_link_role_detected === 'writer' ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-panel border border-warning bg-warning-subtle p-4 text-xs leading-relaxed text-ink"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
          <div>
            <p className="font-semibold text-warning">
              Khuyến nghị bảo mật quan trọng trên Google Drive gốc (0 thao tác sửa tự động đã thực hiện):
            </p>
            <p className="mt-1">
              Qua kiểm tra chỉ đọc (<code className="font-mono">gdrive readonly info</code>), thư
              mục gốc hiện đang bật quyền <code className="font-mono">anyoneWithLink = writer</code>{' '}
              (bất kỳ ai có liên kết đều có quyền chỉnh sửa/xóa). Folio MT tuân thủ nghiêm quy tắc
              chỉ đọc nên không tự ý thay đổi Drive; chủ dự án nên đổi quyền chia sẻ trên Google
              Drive về <strong>Restricted</strong> hoặc tối đa <strong>Viewer</strong>.
            </p>
          </div>
        </div>
      ) : null}

      {/* Verified Dry-Run Counters */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
        {[
          ['Discovered', counts.discovered ?? 0],
          ['Files', counts.files_discovered ?? 0],
          ['Excluded (03)', counts.excluded_private ?? 0],
          ['Restricted', counts.restricted ?? 0],
          ['Pending Review', counts.pending_review ?? 0],
          ['Duplicate Root', counts.duplicate ?? 0],
          ['Shortcut chặn', counts.out_of_scope_shortcut ?? 0],
          ['Lỗi (Failed)', counts.failed ?? 0],
        ].map(([label, val]) => (
          <Panel key={String(label)} className="flex flex-col justify-between p-3">
            <p className="truncate text-[11px] text-muted" title={String(label)}>
              {label}
            </p>
            <p className="mt-1.5 text-lg font-semibold text-ink">{val}</p>
          </Panel>
        ))}
      </div>

      {/* Cohort Invite Generator */}
      <Panel className="p-5">
        <h2 className="text-sm font-semibold text-ink">Cấp mã mời một lần cho thành viên Beta</h2>
        <form onSubmit={createCohortInvite} className="mt-3 flex flex-col gap-2.5 sm:flex-row">
          <input
            type="email"
            value={intendedEmail}
            onChange={(e) => setIntendedEmail(e.target.value)}
            placeholder="Email thành viên (tùy chọn khóa theo đúng Gmail)..."
            aria-label="Email người được mời"
            className="min-h-[40px] flex-1 rounded-input border border-border bg-surface px-3 text-xs text-ink"
          />
          <Button type="submit" size="sm">
            <KeyRound className="h-3.5 w-3.5" />
            <span>Tạo mã mời 1 lần (7 ngày)</span>
          </Button>
        </form>
        {createdInviteCode ? (
          <p className="mt-2.5 text-xs text-ink">
            Mã mời vừa tạo:{' '}
            <code className="rounded bg-subtle px-2 py-1 font-mono font-bold text-primary">
              {createdInviteCode}
            </code>
          </p>
        ) : null}
      </Panel>

      {/* Branch Classification Table */}
      <Panel className="overflow-hidden">
        <div className="border-b border-border bg-subtle px-5 py-3 text-xs font-semibold text-ink">
          Phân loại quyền & Duyệt nhánh tài liệu vào Catalog nhóm
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-subtle/50 text-muted">
              <tr>
                <th className="px-4 py-2.5 font-medium">Nhánh</th>
                <th className="px-3 py-2.5 font-medium">Tên danh mục đã khử ID riêng</th>
                <th className="px-3 py-2.5 font-medium">Phân loại quyền</th>
                <th className="px-3 py-2.5 font-medium">Trạng thái</th>
                <th className="px-4 py-2.5 text-right font-medium">Phê duyệt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.items.map((item) => {
                const blocked =
                  item.review_status === 'excluded_private' ||
                  item.review_status === 'out_of_scope_shortcut';
                const approved = item.review_status === 'approved_link_only';
                return (
                  <tr key={item.id}>
                    <td className="px-4 py-3 font-semibold text-ink">{item.branch_category}</td>
                    <td className="max-w-md px-3 py-3">
                      <div className="font-medium text-ink">{item.display_title}</div>
                      {item.notes ? <div className="mt-0.5 text-muted">{item.notes}</div> : null}
                    </td>
                    <td className="px-3 py-3 text-muted">
                      {item.rights_classification === 'private_excluded'
                        ? 'Loại trừ cá nhân'
                        : item.rights_classification === 'restricted_external_shortcut'
                          ? 'Shortcut ngoài vùng cho phép'
                          : item.rights_classification === 'restricted_third_party'
                            ? 'Bản quyền bên thứ 3 (Hạn chế)'
                            : 'Giữ quyền gốc Google Drive'}
                    </td>
                    <td className="px-3 py-3">
                      {item.review_status === 'excluded_private' ? (
                        <Badge tone="danger">Loại trừ cứng (03)</Badge>
                      ) : item.review_status === 'out_of_scope_shortcut' ? (
                        <Badge tone="danger">Shortcut ngoài phạm vi</Badge>
                      ) : approved ? (
                        <Badge tone="success">Đã duyệt Metadata</Badge>
                      ) : item.review_status === 'restricted' ? (
                        <Badge tone="warning">Hạn chế sao chép</Badge>
                      ) : (
                        <Badge tone="neutral">Chờ chủ dự án duyệt</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {blocked ? (
                        <span className="text-muted">Khóa cứng</span>
                      ) : approved ? (
                        <span className="inline-flex items-center gap-1 font-medium text-success">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Đã xuất bản
                        </span>
                      ) : (
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={approveMutation.isPending}
                          onClick={() => approveMutation.mutate(item.id)}
                        >
                          Duyệt Metadata
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
