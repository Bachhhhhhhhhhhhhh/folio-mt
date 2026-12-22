import { InviteGateCard } from '@/components/invite-gate';
import { requireProtectedPageSession } from '@/lib/server/page-guard';
import { InsightsClient } from './insights-client';

export default async function InsightsPage() {
  const { session, isPendingInvite, isDevFixture } =
    await requireProtectedPageSession('/insights');
  if (isPendingInvite) {
    return <InviteGateCard isDevFixture={isDevFixture} />;
  }
  return <InsightsClient userId={session.userId} />;
}
