import { InviteGateCard } from '@/components/invite-gate';
import { requireProtectedPageSession } from '@/lib/server/page-guard';
import { RoadmapClient } from './roadmap-client';

export default async function RoadmapPage() {
  const { session, isPendingInvite, isDevFixture } = await requireProtectedPageSession('/roadmap');
  if (isPendingInvite) {
    return <InviteGateCard isDevFixture={isDevFixture} />;
  }
  return <RoadmapClient userId={session.userId} />;
}
