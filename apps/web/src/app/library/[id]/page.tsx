import { InviteGateCard } from '@/components/invite-gate';
import { requireProtectedPageSession } from '@/lib/server/page-guard';
import { ReaderClient } from './reader-client';

export default async function DocumentReaderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { session, isPendingInvite, isDevFixture } = await requireProtectedPageSession(
    `/library/${id}`
  );
  if (isPendingInvite) {
    return <InviteGateCard isDevFixture={isDevFixture} />;
  }
  return <ReaderClient userId={session.userId} documentId={id} />;
}
