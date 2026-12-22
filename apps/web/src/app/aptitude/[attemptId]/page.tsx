import { InviteGateCard } from '@/components/invite-gate';
import { requireProtectedPageSession } from '@/lib/server/page-guard';
import { ExamClient } from './exam-client';

export default async function AptitudeAttemptPage({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  const { attemptId } = await params;
  const { session, isPendingInvite, isDevFixture } = await requireProtectedPageSession(
    `/aptitude/${attemptId}`
  );
  if (isPendingInvite) {
    return <InviteGateCard isDevFixture={isDevFixture} />;
  }
  return <ExamClient userId={session.userId} attemptId={attemptId} />;
}
