import { InviteGateCard } from '@/components/invite-gate';
import { requireProtectedPageSession } from '@/lib/server/page-guard';
import { CaseStudioClient } from './case-studio-client';

export default async function CaseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { session, isPendingInvite, isDevFixture } = await requireProtectedPageSession(
    `/cases/${id}`
  );
  if (isPendingInvite) {
    return <InviteGateCard isDevFixture={isDevFixture} />;
  }
  return <CaseStudioClient userId={session.userId} caseId={id} />;
}
