import { InviteGateCard } from '@/components/invite-gate';
import { requireProtectedPageSession } from '@/lib/server/page-guard';
import { AptitudeClient } from './aptitude-client';

export default async function AptitudePage() {
  const { session, isPendingInvite, isDevFixture } =
    await requireProtectedPageSession('/aptitude');
  if (isPendingInvite) {
    return <InviteGateCard isDevFixture={isDevFixture} />;
  }
  return <AptitudeClient userId={session.userId} />;
}
