import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import {
  createSupabaseServerClient,
  DEV_SESSION_COOKIE,
  isSupabaseCloudConfigured,
} from '@/lib/server/auth';

export async function POST() {
  const cookieStore = await cookies();
  cookieStore.delete(DEV_SESSION_COOKIE);

  if (isSupabaseCloudConfigured()) {
    try {
      const supabase = await createSupabaseServerClient();
      await supabase.auth.signOut();
    } catch {
      // Ignore upstream network issues during local logout cleanup
    }
  }

  return NextResponse.json({ ok: true });
}
