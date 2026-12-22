import { InviteGateCard } from '@/components/invite-gate';
import { requireProtectedPageSession } from '@/lib/server/page-guard';
import { CasesClient } from './cases-client';

export default async function CasesPage() {
  const { session, isPendingInvite, isDevFixture } = await requireProtectedPageSession('/cases');
  if (isPendingInvite) {
    return <InviteGateCard isDevFixture={isDevFixture} />;
  }
  return <CasesClient userId={session.userId} />;
}
