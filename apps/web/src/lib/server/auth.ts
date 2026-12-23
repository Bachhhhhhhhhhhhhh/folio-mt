import crypto from 'node:crypto';
import path from 'node:path';
import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import {
  getHostedPostgresEngine,
  getSharedPostgresEngine,
  hashInviteToken,
  type PostgresRlsEngine,
  type WorkspaceDatabase,
} from '@folio/data/server';
import type { FolioUserSession } from '@folio/data';

export const DEV_SESSION_COOKIE = 'folio_dev_session';

export const DEV_FIXTURE_PERSONAS = {
  owner_admin: {
    userId: '11111111-1111-4111-8111-111111111101',
    email: 'bach.owner.dev@folio-local.test',
    displayName: 'Trương Thế Bách (Owner)',
    role: 'admin' as const,
    status: 'active' as const,
  },
  member_a: {
    userId: '11111111-1111-4111-8111-111111111102',
    email: 'linh.candidate.a@folio-local.test',
    displayName: 'Nguyễn Khánh Linh (Member A)',
    role: 'member' as const,
    status: 'active' as const,
  },
  member_b: {
    userId: '11111111-1111-4111-8111-111111111103',
    email: 'minh.candidate.b@folio-local.test',
    displayName: 'Trần Hoàng Minh (Member B)',
    role: 'member' as const,
    status: 'active' as const,
  },
  pending_invitee: {
    userId: '11111111-1111-4111-8111-111111111104',
    email: 'new.applicant@folio-local.test',
    displayName: 'Lê Thảo Vy (Chờ mã mời)',
    role: 'member' as const,
    status: 'pending' as const,
  },
} as const;

export type DevPersonaKey = keyof typeof DEV_FIXTURE_PERSONAS;

export function isSupabaseCloudConfigured(): boolean {
  return Boolean(
    process.env.FOLIO_DATABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY &&
      process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith('https://')
  );
}

export function isDevAuthFixtureEnabled(): boolean {
  return (
    process.env.NODE_ENV !== 'production' &&
    process.env.FOLIO_ENABLE_DEV_AUTH_FIXTURE === '1' &&
    !process.env.NEXT_PUBLIC_SUPABASE_URL &&
    !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY &&
    !process.env.FOLIO_DATABASE_URL
  );
}

function getSigningSecret(): string {
  const configured = process.env.FOLIO_SESSION_SIGNING_SECRET;
  if (configured && configured.length >= 24) return configured;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('FOLIO_SESSION_SIGNING_SECRET_MISSING_IN_PRODUCTION');
  }
  return 'folio-mt-local-dev-only-ephemeral-signing-key-2026';
}

/**
 * Blocks open redirects: permits ONLY clean internal paths like `/today` or `/library/abc`.
 */
export function sanitizeInternalRedirect(rawNext: string | null | undefined): string {
  if (!rawNext) return '/today';
  const trimmed = rawNext.trim();
  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.startsWith('/\\') ||
    trimmed.includes('://') ||
    /[\r\n\t]/.test(trimmed)
  ) {
    return '/today';
  }
  return trimmed;
}

// Sliding-window in-memory rate limiter for sensitive endpoints
const rateBuckets = new Map<string, number[]>();

export function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const timestamps = (rateBuckets.get(key) ?? []).filter((ts) => now - ts < windowMs);
  if (timestamps.length >= maxRequests) {
    rateBuckets.set(key, timestamps);
    return false;
  }
  timestamps.push(now);
  rateBuckets.set(key, timestamps);
  return true;
}

export function signDevSessionToken(payload: {
  userId: string;
  email: string;
  expMs?: number;
}): string {
  const expMs = payload.expMs ?? Date.now() + 7 * 24 * 60 * 60 * 1000;
  const body = Buffer.from(
    JSON.stringify({ sub: payload.userId, email: payload.email.toLowerCase(), exp: expMs }),
    'utf8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifyDevSessionToken(token: string): { userId: string; email: string } | null {
  if (!isDevAuthFixtureEnabled()) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts as [string, string];
  const expected = crypto.createHmac('sha256', getSigningSecret()).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as {
      sub?: string;
      email?: string;
      exp?: number;
    };
    if (!parsed.sub || !parsed.email || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    return { userId: parsed.sub, email: parsed.email };
  } catch {
    return null;
  }
}

export async function createSupabaseServerClient(bearer?: string) {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      ...(bearer ? { global: { headers: { Authorization: `Bearer ${bearer}` } } } : {}),
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // Server Component read-only render pass; middleware/route handlers commit cookies
          }
        },
      },
    }
  );
}

let devInviteSeeded = false;

export async function ensureDevBootstrapInvite(engine: PostgresRlsEngine): Promise<void> {
  if (!isDevAuthFixtureEnabled() || devInviteSeeded) return;
  const admin = DEV_FIXTURE_PERSONAS.owner_admin;
  await engine.provisionVerifiedUser({
    userId: admin.userId,
    email: admin.email,
    displayName: admin.displayName,
    grantInitialMembership: { role: 'admin', status: 'active' },
  });
  await engine.asUser({ userId: admin.userId, email: admin.email }, async (tx) => {
    await tx.query(
      `INSERT INTO public.invitations (token_hash, code_hint, granted_role, single_use, max_uses, expires_at, created_by)
       VALUES ($1, 'BETA', 'member', FALSE, 25, now() + interval '30 days', $2)
       ON CONFLICT (token_hash) DO NOTHING`,
      [hashInviteToken('FOLIO-BETA-2026'), admin.userId]
    );
  });
  devInviteSeeded = true;
}

type ResolvedSession =
  | { session: null; engine: null }
  | { session: FolioUserSession; engine: WorkspaceDatabase };

export const resolveCurrentSession = cache(async (): Promise<ResolvedSession> => {
  let engine: WorkspaceDatabase;

  let verifiedIdentity: {
    userId: string;
    email: string;
    authMode: 'supabase_google_oauth' | 'dev_local_fixture';
  } | null = null;

  let pendingCloudProvision: {
    userId: string;
    email: string;
    displayName?: string;
    grantInitialMembership?: { role: 'admin'; status: 'active' };
  } | null = null;

  if (isSupabaseCloudConfigured()) {
    const supabase = await createSupabaseServerClient();
    const authorization = (await headers()).get('authorization');
    const bearer = authorization?.startsWith('Bearer ') ? authorization.slice(7).trim() : undefined;
    if (authorization && !bearer) return { session: null, engine: null };

    const { data, error } = await supabase.auth.getUser(bearer);
    const user = data?.user;
    if (error || !user?.email || !user.email_confirmed_at || user.app_metadata.provider !== 'google') {
      return { session: null, engine: null };
    }

    const email = user.email.toLowerCase();
    const bootstrapEmails = (process.env.FOLIO_BOOTSTRAP_ADMIN_EMAILS ?? '')
      .split(',')
      .map((value) => value.trim().toLowerCase())
      .filter(Boolean);
    engine = getHostedPostgresEngine(process.env.FOLIO_DATABASE_URL!);
    const fullName = user.user_metadata?.full_name;
    pendingCloudProvision = {
      userId: user.id,
      email,
      displayName: typeof fullName === 'string' ? fullName : undefined,
      grantInitialMembership: bootstrapEmails.includes(email)
        ? { role: 'admin', status: 'active' }
        : undefined,
    };
    verifiedIdentity = { userId: user.id, email, authMode: 'supabase_google_oauth' };
  } else if (isDevAuthFixtureEnabled()) {
    const localEngine = getSharedPostgresEngine();
    engine = localEngine;
    await ensureDevBootstrapInvite(localEngine);
    const cookieStore = await cookies();
    const headerStore = await headers();
    const cookieToken = cookieStore.get(DEV_SESSION_COOKIE)?.value;
    const authHeader = headerStore.get('authorization');
    const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
    const rawToken = cookieToken || bearerToken;

    if (rawToken) {
      const verified = verifyDevSessionToken(rawToken);
      if (verified) {
        verifiedIdentity = {
          userId: verified.userId,
          email: verified.email,
          authMode: 'dev_local_fixture',
        };
      }
    }
  } else {
    return { session: null, engine: null };
  }

  if (!verifiedIdentity) {
    return { session: null, engine: null };
  }

  type HydratedRow = {
    email: string | null;
    display_name: string;
    locale: 'vi' | 'en';
    timezone: string;
    theme_preference: 'light' | 'dark' | 'system';
    onboarding_completed: boolean;
    role: 'member' | 'admin' | null;
    status: 'pending' | 'active' | 'revoked' | null;
  };

  const loadHydrated = () =>
    engine.asUser(
      { userId: verifiedIdentity!.userId, email: verifiedIdentity!.email },
      async (tx) => {
        const res = await tx.query<HydratedRow>(
          `SELECT p.email, p.display_name, p.locale, p.timezone, p.theme_preference,
                  p.onboarding_completed, m.role, m.status
           FROM public.profiles p
           LEFT JOIN public.app_memberships m ON m.user_id = p.id
           WHERE p.id = $1`,
          [verifiedIdentity!.userId]
        );
        return res.rows[0] ?? null;
      }
    );

  // Fast path: 1 single query for returning users; only run provisionVerifiedUser on first login or email change
  let row = await loadHydrated();
  if (
    pendingCloudProvision &&
    (!row || !row.role || row.email?.toLowerCase() !== pendingCloudProvision.email)
  ) {
    await engine.provisionVerifiedUser(pendingCloudProvision);
    row = await loadHydrated();
  }

  if (!row) {
    return { session: null, engine: null };
  }

  return {
    engine,
    session: {
      userId: verifiedIdentity.userId,
      email: verifiedIdentity.email,
      displayName: row.display_name,
      role: row.role ?? 'member',
      membershipStatus: row.status ?? 'pending',
      locale: row.locale ?? 'vi',
      timezone: row.timezone ?? 'Asia/Ho_Chi_Minh',
      themePreference: row.theme_preference ?? 'system',
      onboardingCompleted: Boolean(row.onboarding_completed),
      authMode: verifiedIdentity.authMode,
    },
  };
});

export function getPrivateStorageRootDir(): string {
  let curr = process.cwd();
  for (let i = 0; i < 5; i++) {
    if (curr.endsWith('folio-mt')) break;
    const parent = path.dirname(curr);
    if (parent === curr) break;
    curr = parent;
  }
  return path.join(curr, '.local-data', 'storage');
}

export function getStorageSigningSecret(): string {
  return getSigningSecret();
}
