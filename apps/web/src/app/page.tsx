import { redirect } from 'next/navigation';
import { resolveCurrentSession } from '@/lib/server/auth';

export default async function RootIndexPage() {
  const { session } = await resolveCurrentSession();
  if (!session) {
    redirect('/login');
  }
  redirect('/today');
}
