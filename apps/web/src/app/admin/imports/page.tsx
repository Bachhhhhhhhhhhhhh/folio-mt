import { InviteGateCard } from '@/components/invite-gate';
import { EmptyState } from '@/components/ui';
import { requireProtectedPageSession } from '@/lib/server/page-guard';
import { AdminImportsClient } from './admin-imports-client';

export default async function AdminImportsPage() {
  const { session, isPendingInvite, isDevFixture } =
    await requireProtectedPageSession('/admin/imports');
  if (isPendingInvite) {
    return <InviteGateCard isDevFixture={isDevFixture} />;
  }
  if (session.role !== 'admin') {
    return (
      <EmptyState
        title="Quyền truy cập bị hạn chế (Admin Only)"
        description="Trang đối soát và phê duyệt nguồn tài liệu chỉ dành cho chủ dự án (Admin). Các thành viên nhóm học truy cập học liệu đã duyệt tại mục Thư viện."
      />
    );
  }
  return <AdminImportsClient userId={session.userId} />;
}
