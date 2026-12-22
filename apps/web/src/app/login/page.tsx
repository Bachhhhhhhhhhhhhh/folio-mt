import { redirect } from 'next/navigation';
import {
  isDevAuthFixtureEnabled,
  isSupabaseCloudConfigured,
  resolveCurrentSession,
  sanitizeInternalRedirect,
} from '@/lib/server/auth';
import { LoginClient } from './login-client';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { session } = await resolveCurrentSession();
  const params = await searchParams;
  const nextPath = sanitizeInternalRedirect(params.next);

  if (session) {
    redirect(nextPath);
  }

  return (
    <LoginClient
      nextPath={nextPath}
      errorCode={params.error ?? null}
      supabaseConfigured={isSupabaseCloudConfigured()}
      devFixtureEnabled={isDevAuthFixtureEnabled()}
    />
  );
}
