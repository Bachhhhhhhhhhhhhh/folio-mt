import { InviteGateCard } from '@/components/invite-gate';
import { requireProtectedPageSession } from '@/lib/server/page-guard';
import { InterviewClient } from './interview-client';

export default async function InterviewPage() {
  const { session, isPendingInvite, isDevFixture } =
    await requireProtectedPageSession('/interview');
  if (isPendingInvite) {
    return <InviteGateCard isDevFixture={isDevFixture} />;
  }
  return <InterviewClient userId={session.userId} />;
}
