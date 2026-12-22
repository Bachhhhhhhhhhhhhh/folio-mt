import { InviteGateCard } from '@/components/invite-gate';
import { requireProtectedPageSession } from '@/lib/server/page-guard';
import { TodayClient } from './today-client';

export default async function TodayPage() {
  const { session, isPendingInvite, isDevFixture } = await requireProtectedPageSession('/today');
  if (isPendingInvite) {
    return <InviteGateCard isDevFixture={isDevFixture} />;
  }
  return <TodayClient userId={session.userId} displayName={session.displayName} />;
}
