import { redirect } from 'next/navigation';
import { isDevAuthFixtureEnabled, resolveCurrentSession } from '@/lib/server/auth';
import type { FolioUserSession } from '@folio/data';
import type { PostgresRlsEngine } from '@folio/data/server';

export async function requireProtectedPageSession(nextPath: string): Promise<{
  session: FolioUserSession;
  engine: PostgresRlsEngine;
  isPendingInvite: boolean;
  isDevFixture: boolean;
}> {
  const { session, engine } = await resolveCurrentSession();
  if (!session) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }
  return {
    session,
    engine,
    isPendingInvite: session.membershipStatus !== 'active',
    isDevFixture: isDevAuthFixtureEnabled(),
  };
}
