import { InviteGateCard } from '@/components/invite-gate';
import { requireProtectedPageSession } from '@/lib/server/page-guard';
import { NotesClient } from './notes-client';

export default async function NotesPage() {
  const { session, isPendingInvite, isDevFixture } = await requireProtectedPageSession('/notes');
  if (isPendingInvite) {
    return <InviteGateCard isDevFixture={isDevFixture} />;
  }
  return <NotesClient userId={session.userId} />;
}
