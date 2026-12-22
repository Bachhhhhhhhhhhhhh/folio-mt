import { InviteGateCard } from '@/components/invite-gate';
import { requireProtectedPageSession } from '@/lib/server/page-guard';
import { ApplicationsClient } from './applications-client';

export default async function ApplicationsPage() {
  const { session, isPendingInvite, isDevFixture } =
    await requireProtectedPageSession('/applications');
  if (isPendingInvite) {
    return <InviteGateCard isDevFixture={isDevFixture} />;
  }
  return <ApplicationsClient userId={session.userId} />;
}
