import { NextResponse, type NextRequest } from 'next/server';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { getSharedPostgresEngine } from '@folio/data/server';
import {
  checkRateLimit,
  DEV_FIXTURE_PERSONAS,
  DEV_SESSION_COOKIE,
  ensureDevBootstrapInvite,
  isDevAuthFixtureEnabled,
  sanitizeInternalRedirect,
  signDevSessionToken,
  type DevPersonaKey,
} from '@/lib/server/auth';

const Schema = z.object({
  persona: z.enum(['owner_admin', 'member_a', 'member_b', 'pending_invitee']),
  next: z.string().optional(),
});

export async function POST(request: NextRequest) {
  if (!isDevAuthFixtureEnabled()) {
    return NextResponse.json(
      { error: 'DEV_FIXTURE_DISABLED_IN_PRODUCTION' },
      { status: 403 }
    );
  }

  const ip = request.headers.get('x-forwarded-for') ?? 'local';
  if (!checkRateLimit(`dev-auth:${ip}`, 40, 60_000)) {
    return NextResponse.json({ error: 'RATE_LIMITED' }, { status: 429 });
  }

  const parsed = Schema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: 'INVALID_PERSONA' }, { status: 400 });
  }

  const engine = getSharedPostgresEngine();
  await engine.init();
  await ensureDevBootstrapInvite(engine);

  const persona = DEV_FIXTURE_PERSONAS[parsed.data.persona as DevPersonaKey];
  await engine.provisionVerifiedUser({
    userId: persona.userId,
    email: persona.email,
    displayName: persona.displayName,
    grantInitialMembership: {
      role: persona.role,
      status: persona.status,
    },
  });

  const token = signDevSessionToken({
    userId: persona.userId,
    email: persona.email,
  });

  const cookieStore = await cookies();
  cookieStore.set(DEV_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: false,
    path: '/',
    maxAge: 7 * 24 * 60 * 60,
  });

  return NextResponse.json({
    ok: true,
    token, // Returned only in non-prod fixture so local Expo Mobile simulator/harness can test Bearer RLS sync
    redirectTo: sanitizeInternalRedirect(parsed.data.next),
    userId: persona.userId,
  });
}
