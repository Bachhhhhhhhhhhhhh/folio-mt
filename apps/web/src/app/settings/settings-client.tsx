'use client';

import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, LogOut, Save, ShieldAlert, Trash2 } from 'lucide-react';
import { folioQueryKeys } from '@folio/data';
import type { SupportedLocale, ThemePreference } from '@folio/design';
import { useFolioApp } from '@/components/providers';
import { Badge, Button, PageHeader, Panel } from '@/components/ui';
import { MobileAppInstallCard } from '@/components/mobile-app-card';

interface SettingsPayload {
  profile: {
    id: string;
    email: string;
    display_name: string;
    locale: SupportedLocale;
    timezone: string;
    theme_preference: ThemePreference;
    ai_opt_in: boolean;
    notification_opt_in: boolean;
  };
  runtime: {
    supabaseCloudConnected: boolean;
    aiCoachConfigured: boolean;
    version: string;
  };
}

export function SettingsClient({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const {
    session,
    setLocale: setAppLocale,
    setThemePreference: setAppTheme,
    clearUserCacheAndSignOut,
    refreshSession,
  } = useFolioApp();

  const { data, isLoading } = useQuery<SettingsPayload>({
    queryKey: folioQueryKeys.settings(userId),
    queryFn: async () => {
      const res = await fetch('/api/settings', { cache: 'no-store' });
      if (!res.ok) throw new Error('SETTINGS_LOAD_FAILED');
      return res.json();
    },
  });

  const [displayName, setDisplayName] = useState('');
  const [locale, setLocale] = useState<SupportedLocale>('vi');
  const [timezone, setTimezone] = useState('Asia/Ho_Chi_Minh');
  const [themePref, setThemePref] = useState<ThemePreference>('system');
  const [aiOptIn, setAiOptIn] = useState(false);
  const [notifOptIn, setNotifOptIn] = useState(false);
  const [erasePhrase, setErasePhrase] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (data?.profile) {
      setDisplayName(data.profile.display_name);
      setLocale(data.profile.locale);
      setTimezone(data.profile.timezone);
      setThemePref(data.profile.theme_preference);
      setAiOptIn(Boolean(data.profile.ai_opt_in));
      setNotifOptIn(Boolean(data.profile.notification_opt_in));
    }
  }, [data?.profile]);

  const saveProfile = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName,
          locale,
          timezone,
          themePreference: themePref,
          aiOptIn,
          notificationOptIn: notifOptIn,
        }),
      });
      if (!res.ok) throw new Error('SAVE_FAILED');
      return res.json();
    },
    onSuccess: async () => {
      setAppLocale(locale);
      setAppTheme(themePref);
      await refreshSession();
      queryClient.invalidateQueries({ queryKey: folioQueryKeys.settings(userId) });
      setStatusMsg('Đã lưu tùy chọn hồ sơ & đồng bộ giao diện.');
    },
  });

  const handleExport = async () => {
    const res = await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'export_my_data' }),
    });
    const json = (await res.json()) as { exportBundle?: unknown };
    if (res.ok && json.exportBundle) {
      const blob = new Blob([JSON.stringify(json.exportBundle, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `folio-mt-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMsg('Đã tải xuống bản xuất toàn bộ dữ liệu cá nhân (JSON).');
    }
  };

  const handleErase = async () => {
    const res = await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'erase_my_data',
        confirmationPhrase: erasePhrase,
      }),
    });
    const json = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok) {
      setStatusMsg(json.error ?? 'Cụm từ xác nhận chưa chính xác.');
      return;
    }
    setErasePhrase('');
    queryClient.clear();
    setStatusMsg('Đã xóa sạch toàn bộ ghi chú, tiến độ, lịch sử thi và tệp CV cá nhân.');
  };

  if (isLoading || !data) {
    return <div className="h-72 animate-pulse rounded-panel bg-subtle" />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Tài khoản, Quyền riêng tư & Đồng bộ"
        title="Cài đặt hệ thống"
        description="Quản lý tùy chọn hiển thị, kiểm soát quyền sử dụng dữ liệu và xuất/xóa dữ liệu cá nhân."
      />

      {statusMsg ? (
        <div className="rounded-input border border-border bg-subtle px-4 py-2.5 text-xs font-medium text-ink">
          {statusMsg}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Profile & Appearance Form (7 cols) */}
        <Panel className="space-y-4 p-5 lg:col-span-7">
          <h2 className="text-base font-semibold text-ink">Hồ sơ & Giao diện</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveProfile.mutate();
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="set-name" className="block text-xs font-medium text-ink">
                  Tên hiển thị
                </label>
                <input
                  id="set-name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded-input border border-border bg-surface px-3 text-sm text-ink"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-ink">Email đăng nhập</label>
                <input
                  disabled
                  value={data.profile.email}
                  className="mt-1 min-h-[40px] w-full rounded-input border border-border bg-subtle px-3 text-sm text-muted"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="set-locale" className="block text-xs font-medium text-ink">
                  Ngôn ngữ (i18n)
                </label>
                <select
                  id="set-locale"
                  value={locale}
                  onChange={(e) => setLocale(e.target.value as SupportedLocale)}
                  className="mt-1 min-h-[40px] w-full rounded-input border border-border bg-surface px-3 text-xs text-ink"
                >
                  <option value="vi">Tiếng Việt (Mặc định)</option>
                  <option value="en">English</option>
                </select>
              </div>

              <div>
                <label htmlFor="set-theme" className="block text-xs font-medium text-ink">
                  Giao diện
                </label>
                <select
                  id="set-theme"
                  value={themePref}
                  onChange={(e) => setThemePref(e.target.value as ThemePreference)}
                  className="mt-1 min-h-[40px] w-full rounded-input border border-border bg-surface px-3 text-xs text-ink"
                >
                  <option value="system">Theo hệ thống</option>
                  <option value="light">Sáng (Forest Light)</option>
                  <option value="dark">Tối (Forest Dark)</option>
                </select>
              </div>

              <div>
                <label htmlFor="set-tz" className="block text-xs font-medium text-ink">
                  Múi giờ hiển thị hạn nộp
                </label>
                <select
                  id="set-tz"
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded-input border border-border bg-surface px-3 text-xs text-ink"
                >
                  <option value="Asia/Ho_Chi_Minh">Asia/Ho_Chi_Minh (GMT+7)</option>
                  <option value="Asia/Singapore">Asia/Singapore (GMT+8)</option>
                  <option value="UTC">UTC</option>
                </select>
              </div>
            </div>

            <div className="space-y-2 border-t border-border pt-3 text-xs">
              <label className="flex items-center gap-2.5 text-ink">
                <input
                  type="checkbox"
                  checked={notifOptIn}
                  onChange={(e) => setNotifOptIn(e.target.checked)}
                  className="h-4 w-4 accent-[#3B5D46]"
                />
                <span>Nhắc lịch ôn tập trong ứng dụng (không lộ nội dung riêng trên màn hình khóa)</span>
              </label>

              <label className="flex items-center gap-2.5 text-ink">
                <input
                  type="checkbox"
                  checked={aiOptIn}
                  disabled={!data.runtime.aiCoachConfigured}
                  onChange={(e) => setAiOptIn(e.target.checked)}
                  className="h-4 w-4 accent-[#3B5D46]"
                />
                <span>
                  Cho phép gửi câu hỏi tới AI Coach qua server-proxy (Mặc định tắt; không bao giờ gửi CV riêng)
                </span>
              </label>
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit" size="sm" disabled={saveProfile.isPending}>
                <Save className="h-4 w-4" />
                <span>Lưu cài đặt</span>
              </Button>
            </div>
          </form>
        </Panel>

        {/* Runtime Sync, AI Gate, Export & Erase (5 cols) */}
        <div className="space-y-5 lg:col-span-5">
          <MobileAppInstallCard />

          <Panel className="space-y-2.5 p-5 text-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink">Trạng thái đồng bộ & Hạ tầng</h2>
              <Badge tone="primary">{data.runtime.version}</Badge>
            </div>
            <p className="text-muted">
              Chế độ phiên: <strong className="text-ink">{session?.authMode}</strong>
            </p>
            <p className="text-muted">
              Supabase Cloud:{' '}
              <strong className="text-ink">
                {data.runtime.supabaseCloudConnected
                  ? 'Đã kết nối trực tuyến'
                  : 'Local PostgreSQL RLS (PGlite) — chờ cấu hình khóa Cloud'}
              </strong>
            </p>
            <p className="text-muted">
              AI Coach:{' '}
              <strong className="text-ink">
                {data.runtime.aiCoachConfigured
                  ? 'Sẵn sàng (cần người dùng bật Opt-in)'
                  : 'Đang khóa trung thực (chưa cấu hình AI_API_KEY)'}
              </strong>
            </p>
          </Panel>

          <Panel className="space-y-3 p-5">
            <h2 className="text-sm font-semibold text-ink">Quyền dữ liệu cá nhân & Phiên đăng nhập</h2>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={handleExport}>
                <Download className="h-3.5 w-3.5" />
                <span>Xuất dữ liệu của tôi (JSON)</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                data-testid="settings-logout-btn"
                onClick={() => clearUserCacheAndSignOut()}
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Đăng xuất & Xóa cache thiết bị</span>
              </Button>
            </div>

            <div className="space-y-2 border-t border-border pt-3">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-danger">
                <ShieldAlert className="h-4 w-4" />
                <span>Xóa toàn bộ dữ liệu học tập cá nhân</span>
              </p>
              <p className="text-xs text-muted">
                Nhập chính xác <code className="font-mono font-semibold text-ink">XOA DU LIEU CA NHAN</code>{' '}
                để xóa toàn bộ ghi chú, thẻ SRS, STAR, CV riêng và lịch sử thi của tài khoản này.
              </p>
              <div className="flex gap-2">
                <input
                  value={erasePhrase}
                  onChange={(e) => setErasePhrase(e.target.value)}
                  placeholder="XOA DU LIEU CA NHAN"
                  aria-label="Cụm từ xác nhận xóa dữ liệu"
                  className="min-h-[38px] flex-1 rounded-input border border-border bg-surface px-2.5 text-xs text-ink"
                />
                <Button
                  variant="danger"
                  size="sm"
                  disabled={erasePhrase !== 'XOA DU LIEU CA NHAN'}
                  onClick={handleErase}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Xóa</span>
                </Button>
              </div>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
