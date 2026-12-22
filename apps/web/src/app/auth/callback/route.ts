import { NextResponse, type NextRequest } from 'next/server';
import {
  createSupabaseServerClient,
  isSupabaseCloudConfigured,
  sanitizeInternalRedirect,
} from '@/lib/server/auth';

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code');
  const oauthError = request.nextUrl.searchParams.get('error');
  const next = sanitizeInternalRedirect(request.nextUrl.searchParams.get('next'));

  if (oauthError) {
    return NextResponse.redirect(new URL('/login?error=oauth_consent_denied', request.url));
  }

  if (!code || !isSupabaseCloudConfigured()) {
    return NextResponse.redirect(new URL('/login?error=invalid_oauth_callback', request.url));
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(new URL('/login?error=oauth_exchange_failed', request.url));
  }

  return NextResponse.redirect(new URL(next, request.url));
}
