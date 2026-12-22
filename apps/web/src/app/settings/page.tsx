import { requireProtectedPageSession } from '@/lib/server/page-guard';
import { SettingsClient } from './settings-client';

export default async function SettingsPage() {
  const { session } = await requireProtectedPageSession('/settings');
  return <SettingsClient userId={session.userId} />;
}
