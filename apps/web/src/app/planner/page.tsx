import { InviteGateCard } from '@/components/invite-gate';
import { requireProtectedPageSession } from '@/lib/server/page-guard';
import { PlannerClient } from './planner-client';

export default async function PlannerPage() {
  const { session, isPendingInvite, isDevFixture } = await requireProtectedPageSession('/planner');
  if (isPendingInvite) {
    return <InviteGateCard isDevFixture={isDevFixture} />;
  }
  return <PlannerClient userId={session.userId} />;
}
