import { NextResponse } from 'next/server';
import {
  isDevAuthFixtureEnabled,
  isSupabaseCloudConfigured,
  resolveCurrentSession,
} from '@/lib/server/auth';

export async function GET() {
  const { session } = await resolveCurrentSession();
  return NextResponse.json({
    session,
    capabilities: {
      supabaseGoogleOAuthConfigured: isSupabaseCloudConfigured(),
      devAuthFixtureEnabled: isDevAuthFixtureEnabled(),
      aiCoachConfigured: Boolean(process.env.AI_API_KEY && process.env.AI_BASE_URL),
    },
  });
}
