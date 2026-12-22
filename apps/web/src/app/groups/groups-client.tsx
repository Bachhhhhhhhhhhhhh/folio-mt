'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound, Plus, Share2, ShieldOff } from 'lucide-react';
import { folioQueryKeys } from '@folio/data';
import { formatDateVi } from '@folio/domain';
import { Badge, Button, EmptyState, PageHeader, Panel } from '@/components/ui';

interface GroupsPayload {
  groups: Array<{
    id: string;
    name: string;
    description: string;
    is_owner: boolean;
    member_count: number;
  }>;
  sharedResources: Array<{
    id: string;
    group_id: string;
    resource_type: string;
    resource_id: string;
    resource_title: string;
    expires_at: string | null;
    created_at: string;
    can_revoke: boolean;
  }>;
  shareableNotes: Array<{
    id: string;
    title: string;
  }>;
}

export function GroupsClient({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery<GroupsPayload>({
    queryKey: folioQueryKeys.groups(userId),
    queryFn: async () => {
      const res = await fetch('/api/groups', { cache: 'no-store' });
      if (!res.ok) throw new Error('GROUPS_LOAD_FAILED');
      return res.json();
    },
  });

  const [groupName, setGroupName] = useState('');
  const [groupDesc, setGroupDesc] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [generatedInvite, setGeneratedInvite] = useState<string | null>(null);
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const [selectedNoteId, setSelectedNoteId] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const mutateGroups = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const res = await fetch('/api/groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        inviteCode?: string;
        error?: string;
      };
      if (!res.ok) throw new Error(json.error ?? 'GROUP_OP_FAILED');
      return json;
    },
    onSuccess: (res, vars) => {
      if (res.inviteCode) {
        setGeneratedInvite(res.inviteCode);
      }
      if (vars.action === 'create_group') {
        setGroupName('');
        setGroupDesc('');
        setFeedback('Đã tạo nhóm học kín.');
      } else if (vars.action === 'join_group') {
        setJoinCode('');
        setFeedback('Đã tham gia nhóm thành công.');
      } else if (vars.action === 'share_resource') {
        setFeedback('Đã cấp quyền đọc có kiểm soát cho nhóm.');
      } else if (vars.action === 'revoke_share') {
        setFeedback('Đã thu hồi quyền chia sẻ ngay lập tức.');
      }
      queryClient.invalidateQueries({ queryKey: folioQueryKeys.groups(userId) });
      queryClient.invalidateQueries({ queryKey: folioQueryKeys.notes(userId) });
    },
    onError: (err) => {
      setFeedback(err instanceof Error ? err.message : 'Thao tác nhóm không thành công.');
    },
  });

  if (isLoading || !data) {
    return <div className="h-72 animate-pulse rounded-panel bg-subtle" />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Học nhóm có kiểm soát ACL"
        title="Nhóm ôn luyện Invite-Only"
        description="Không công khai email thành viên, không có bảng xếp hạng điểm thi. CV, điểm Aptitude, trạng thái ứng tuyển và ghi chú cá nhân vẫn riêng tư tuyệt đối; chỉ những tài nguyên bạn chọn chia sẻ mới mở quyền đọc cho nhóm và có thể thu hồi bất kỳ lúc nào."
      />

      {feedback ? (
        <div className="rounded-input border border-border bg-subtle px-4 py-2.5 text-xs font-medium text-ink">
          {feedback}
        </div>
      ) : null}

      {generatedInvite ? (
        <Panel className="border-primary p-4 text-xs">
          <span className="font-semibold text-ink">Mã mời nhóm có hạn 7 ngày (lưu gửi riêng): </span>
          <code className="ml-1 rounded bg-subtle px-2 py-1 font-mono text-sm font-bold text-primary">
            {generatedInvite}
          </code>
        </Panel>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Create or Join Group (5 cols) */}
        <div className="space-y-5 lg:col-span-5">
          <Panel className="space-y-3 p-5">
            <h2 className="text-sm font-semibold text-ink">Tạo nhóm học mới</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (groupName.trim().length < 2) return;
                mutateGroups.mutate({
                  action: 'create_group',
                  name: groupName.trim(),
                  description: groupDesc.trim(),
                });
              }}
              className="space-y-3"
            >
              <div>
                <label htmlFor="grp-name" className="block text-xs font-medium text-ink">
                  Tên nhóm
                </label>
                <input
                  id="grp-name"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  placeholder="Ví dụ: Nhóm giải Case FMCG Tối Thứ 5"
                  className="mt-1 min-h-[40px] w-full rounded-input border border-border bg-surface px-3 text-sm text-ink"
                />
              </div>
              <div>
                <label htmlFor="grp-desc" className="block text-xs font-medium text-ink">
                  Mục tiêu nhóm
                </label>
                <input
                  id="grp-desc"
                  value={groupDesc}
                  onChange={(e) => setGroupDesc(e.target.value)}
                  placeholder="Luyện mock AC 4 bạn tuần 2 buổi..."
                  className="mt-1 min-h-[38px] w-full rounded-input border border-border bg-surface px-3 text-xs text-ink"
                />
              </div>
              <Button type="submit" size="sm" disabled={mutateGroups.isPending}>
                <Plus className="h-4 w-4" />
                <span>Khởi tạo nhóm kín</span>
              </Button>
            </form>
          </Panel>

          <Panel className="space-y-3 p-5">
            <h2 className="text-sm font-semibold text-ink">Tham gia nhóm bằng mã mời</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (joinCode.trim().length < 4) return;
                mutateGroups.mutate({
                  action: 'join_group',
                  inviteCode: joinCode.trim(),
                });
              }}
              className="flex gap-2"
            >
              <input
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value)}
                placeholder="Nhập mã GRP-..."
                aria-label="Mã mời nhóm"
                className="min-h-[40px] flex-1 rounded-input border border-border bg-surface px-3 text-xs text-ink"
              />
              <Button type="submit" variant="secondary" size="sm" disabled={mutateGroups.isPending}>
                <KeyRound className="h-3.5 w-3.5" />
                <span>Tham gia</span>
              </Button>
            </form>
          </Panel>
        </div>

        {/* Active Groups & Scoped Resource Sharing (7 cols) */}
        <div className="space-y-5 lg:col-span-7">
          <Panel className="p-5">
            <h2 className="text-sm font-semibold text-ink">Các nhóm bạn đang tham gia</h2>
            {data.groups.length === 0 ? (
              <div className="mt-4">
                <EmptyState
                  title="Bạn chưa tham gia nhóm học nào"
                  description="Tạo nhóm riêng cho bạn bè cùng ôn MT hoặc nhập mã mời từ trưởng nhóm."
                />
              </div>
            ) : (
              <ul className="mt-3 divide-y divide-border">
                {data.groups.map((g) => (
                  <li
                    key={g.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-ink">{g.name}</span>
                        <Badge tone="neutral">{g.member_count} thành viên</Badge>
                        {g.is_owner ? <Badge tone="primary">Owner</Badge> : null}
                      </div>
                      {g.description ? (
                        <p className="mt-0.5 text-xs text-muted">{g.description}</p>
                      ) : null}
                    </div>

                    {g.is_owner ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          mutateGroups.mutate({
                            action: 'create_invite',
                            groupId: g.id,
                            maxUses: 5,
                          })
                        }
                      >
                        Tạo mã mời 7 ngày
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          {data.groups.length > 0 && data.shareableNotes.length > 0 ? (
            <Panel className="space-y-3 p-5">
              <h2 className="text-sm font-semibold text-ink">
                Chia sẻ chọn lọc 1 ghi chú của bạn sang nhóm (Chỉ cấp quyền đọc)
              </h2>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <select
                  aria-label="Chọn nhóm nhận chia sẻ"
                  value={selectedGroupId || data.groups[0]!.id}
                  onChange={(e) => setSelectedGroupId(e.target.value)}
                  className="min-h-[38px] rounded-input border border-border bg-surface px-2.5 text-xs text-ink"
                >
                  {data.groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      Nhóm: {g.name}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Chọn ghi chú muốn chia sẻ"
                  value={selectedNoteId || data.shareableNotes[0]!.id}
                  onChange={(e) => setSelectedNoteId(e.target.value)}
                  className="min-h-[38px] rounded-input border border-border bg-surface px-2.5 text-xs text-ink"
                >
                  {data.shareableNotes.map((n) => (
                    <option key={n.id} value={n.id}>
                      Ghi chú: {n.title}
                    </option>
                  ))}
                </select>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  mutateGroups.mutate({
                    action: 'share_resource',
                    groupId: selectedGroupId || data.groups[0]!.id,
                    resourceType: 'note',
                    resourceId: selectedNoteId || data.shareableNotes[0]!.id,
                    expiresInDays: 14,
                  })
                }
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>Chia sẻ quyền đọc (tự hết hạn sau 14 ngày)</span>
              </Button>
            </Panel>
          ) : null}

          {data.sharedResources.length > 0 ? (
            <Panel className="p-5">
              <h2 className="text-sm font-semibold text-ink">Tài nguyên đang chia sẻ trong nhóm</h2>
              <ul className="mt-3 divide-y divide-border text-xs">
                {data.sharedResources.map((sr) => (
                  <li key={sr.id} className="flex items-center justify-between gap-2 py-2.5">
                    <div>
                      <span className="font-semibold text-ink">{sr.resource_title}</span>
                      <p className="text-muted">
                        Loại: {sr.resource_type}
                        {sr.expires_at ? ` · Hết hạn ${formatDateVi(sr.expires_at)}` : ''}
                      </p>
                    </div>
                    {sr.can_revoke ? (
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() =>
                          mutateGroups.mutate({ action: 'revoke_share', shareId: sr.id })
                        }
                      >
                        <ShieldOff className="h-3.5 w-3.5" />
                        <span>Thu hồi ngay</span>
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}
        </div>
      </div>
    </div>
  );
}
