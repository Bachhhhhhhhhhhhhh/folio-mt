'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Copy, KeyRound, RefreshCw, Trash2 } from 'lucide-react';
import { folioQueryKeys } from '@folio/data';
import { Badge, Button, PageHeader, Panel } from '@/components/ui';

interface SavedInvitation {
  id: string;
  code_hint: string;
  intended_email: string | null;
  granted_role: string;
  single_use: boolean;
  max_uses: number;
  used_count: number;
  expires_at: string;
  revoked_at: string | null;
  created_at: string;
}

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
  const [customInviteCode, setCustomInviteCode] = useState('');
  const [maxUses, setMaxUses] = useState(30);
  const [expiresInDays, setExpiresInDays] = useState(180);
  const [inviteMessage, setInviteMessage] = useState<string | null>(null);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const { data, isLoading } = useQuery<AdminImportsPayload>({
    queryKey: folioQueryKeys.adminImports(userId),
    queryFn: async () => {
      const res = await fetch('/api/admin/imports', { cache: 'no-store' });
      if (!res.ok) throw new Error('ADMIN_IMPORTS_FAILED');
      return res.json();
    },
  });

  const { data: invitesData, refetch: refetchInvites } = useQuery<{
    invitations: SavedInvitation[];
  }>({
    queryKey: ['folio', userId, 'admin-invites'],
    queryFn: async () => {
      const res = await fetch('/api/invites', { cache: 'no-store' });
      if (!res.ok) throw new Error('INVITES_LOAD_FAILED');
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
    setInviteError(null);
    setInviteMessage(null);
    const trimmed = customInviteCode.trim();
    if (trimmed.length > 0 && trimmed.length < 4) {
      setInviteError('Mã mời tự nhập cần ít nhất 4 ký tự.');
      return;
    }
    const res = await fetch('/api/invites', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'create',
        customCode: trimmed || undefined,
        maxUses,
        expiresInDays,
      }),
    });
    const json = (await res.json()) as { rawCode?: string; error?: string };
    if (!res.ok) {
      setInviteError(json.error ?? 'Không thể lưu mã mời.');
      return;
    }
    if (json.rawCode) {
      setInviteMessage(`Đã lưu mã mời: ${json.rawCode}`);
      setCustomInviteCode('');
      void refetchInvites();
    }
  };

  const revokeInvite = async (invitationId: string) => {
    const res = await fetch('/api/invites', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'revoke', invitationId }),
    });
    if (res.ok) {
      void refetchInvites();
    }
  };

  const copyCode = async (id: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1800);
    } catch {
      // ignore clipboard errors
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

      {/* Custom Cohort Invite Code Manager */}
      <Panel className="space-y-4 p-5">
        <div>
          <h2 className="text-sm font-semibold text-ink">
            Tạo &amp; Lưu mã mời thành viên (không cần Gmail)
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            Nhập mã mời tùy ý bạn muốn dùng (hoặc để trống để hệ thống tự sinh), bấm Lưu là mã có hiệu lực ngay và được lưu lại ngay bên dưới.
          </p>
        </div>

        <form onSubmit={createCohortInvite} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
          <input
            type="text"
            value={customInviteCode}
            onChange={(e) => setCustomInviteCode(e.target.value)}
            placeholder="Nhập mã mời tự chọn (VD: BACH-MT-2027, NHOM-CASE-01)..."
            aria-label="Mã mời tự nhập"
            className="min-h-[40px] rounded-input border border-border bg-surface px-3 font-mono text-xs text-ink sm:col-span-6"
          />
          <select
            aria-label="Số lượt sử dụng"
            value={maxUses}
            onChange={(e) => setMaxUses(Number(e.target.value))}
            className="min-h-[40px] rounded-input border border-border bg-surface px-2.5 text-xs text-ink sm:col-span-2"
          >
            <option value={1}>1 lượt</option>
            <option value={10}>10 lượt</option>
            <option value={30}>30 lượt</option>
            <option value={100}>100 lượt</option>
            <option value={500}>500 lượt</option>
          </select>
          <select
            aria-label="Thời hạn mã mời"
            value={expiresInDays}
            onChange={(e) => setExpiresInDays(Number(e.target.value))}
            className="min-h-[40px] rounded-input border border-border bg-surface px-2.5 text-xs text-ink sm:col-span-2"
          >
            <option value={7}>7 ngày</option>
            <option value={30}>30 ngày</option>
            <option value={180}>180 ngày</option>
            <option value={365}>365 ngày</option>
          </select>
          <Button type="submit" size="sm" className="sm:col-span-2">
            <KeyRound className="h-3.5 w-3.5" />
            <span>Lưu mã mời</span>
          </Button>
        </form>

        {inviteError ? (
          <p className="text-xs font-medium text-danger">{inviteError}</p>
        ) : null}
        {inviteMessage ? (
          <p className="text-xs font-medium text-primary">{inviteMessage}</p>
        ) : null}

        {/* Saved Invite Codes List */}
        {invitesData && invitesData.invitations.length > 0 ? (
          <div className="space-y-2 border-t border-border pt-3">
            <p className="text-xs font-semibold text-ink">
              Danh sách mã mời đã lưu ({invitesData.invitations.length})
            </p>
            <div className="divide-y divide-border rounded-input border border-border bg-bg">
              {invitesData.invitations.map((inv) => {
                const isExpired = new Date(inv.expires_at).getTime() < Date.now();
                const isUsedUp = inv.used_count >= inv.max_uses;
                const isActive = !inv.revoked_at && !isExpired && !isUsedUp;
                return (
                  <div
                    key={inv.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <code className="rounded bg-surface px-2 py-0.5 font-mono font-semibold text-ink">
                        {inv.code_hint}
                      </code>
                      <Badge tone={isActive ? 'success' : 'neutral'}>
                        {inv.revoked_at
                          ? 'Đã thu hồi'
                          : isExpired
                            ? 'Hết hạn'
                            : isUsedUp
                              ? 'Hết lượt'
                              : 'Đang hoạt động'}
                      </Badge>
                      <span className="text-muted">
                        Đã dùng {inv.used_count}/{inv.max_uses} · Hết hạn{' '}
                        {new Date(inv.expires_at).toLocaleDateString('vi-VN')}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => copyCode(inv.id, inv.code_hint)}
                        className="inline-flex items-center gap-1 rounded-input border border-border bg-surface px-2 py-1 text-[11px] font-medium text-ink hover:bg-subtle"
                      >
                        <Copy className="h-3 w-3" />
                        <span>{copiedId === inv.id ? 'Đã chép' : 'Chép'}</span>
                      </button>
                      {isActive ? (
                        <button
                          type="button"
                          onClick={() => revokeInvite(inv.id)}
                          className="inline-flex items-center gap-1 rounded-input border border-danger/30 bg-danger-subtle px-2 py-1 text-[11px] font-medium text-danger hover:opacity-90"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>Thu hồi</span>
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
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
