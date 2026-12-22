import { InviteGateCard } from '@/components/invite-gate';
import { requireProtectedPageSession } from '@/lib/server/page-guard';
import { GroupsClient } from './groups-client';

export default async function GroupsPage() {
  const { session, isPendingInvite, isDevFixture } = await requireProtectedPageSession('/groups');
  if (isPendingInvite) {
    return <InviteGateCard isDevFixture={isDevFixture} />;
  }
  return <GroupsClient userId={session.userId} />;
}
