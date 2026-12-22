import { NextResponse, type NextRequest } from 'next/server';
import {
  checkRateLimit,
  createSupabaseServerClient,
  isSupabaseCloudConfigured,
  sanitizeInternalRedirect,
} from '@/lib/server/auth';

export async function GET(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for') ?? 'local';
  if (!checkRateLimit(`oauth:${ip}`, 20, 60_000)) {
    return NextResponse.redirect(new URL('/login?error=rate_limited', request.url));
  }

  const next = sanitizeInternalRedirect(request.nextUrl.searchParams.get('next'));

  if (!isSupabaseCloudConfigured()) {
    return NextResponse.redirect(
      new URL('/login?error=supabase_oauth_pending_config', request.url)
    );
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${appUrl}/auth/callback?next=${encodeURIComponent(next)}`,
      scopes: 'openid email profile',
      queryParams: {
        access_type: 'offline',
        prompt: 'select_account',
      },
    },
  });

  if (error || !data?.url) {
    return NextResponse.redirect(new URL('/login?error=oauth_start_failed', request.url));
  }

  return NextResponse.redirect(data.url);
}
