import { InviteGateCard } from '@/components/invite-gate';
import { requireProtectedPageSession } from '@/lib/server/page-guard';
import { LibraryClient } from './library-client';

export default async function LibraryPage() {
  const { session, isPendingInvite, isDevFixture } = await requireProtectedPageSession('/library');
  if (isPendingInvite) {
    return <InviteGateCard isDevFixture={isDevFixture} />;
  }
  return <LibraryClient userId={session.userId} />;
}
