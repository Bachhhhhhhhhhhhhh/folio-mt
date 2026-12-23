'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Clock, Lock, ShieldCheck } from 'lucide-react';
import { useFolioApp } from '@/components/providers';
import { Badge, Button, Panel } from '@/components/ui';
import { Lobby3DSphere } from '@/components/lobby-3d-sphere';
import { MobileAppInstallCard } from '@/components/mobile-app-card';
import {
  computeVietnamAlmanac,
  LobbyAlmanacPanel,
  useLobbyWeather,
  VIETNAM_CITIES,
  type LobbyCity,
} from '@/components/lobby-almanac';

const ERROR_MESSAGES: Record<string, string> = {
  supabase_oauth_pending_config:
    'Máy chủ chưa cấu hình NEXT_PUBLIC_SUPABASE_URL và Google Provider trên Supabase Cloud. Xem docs/OPERATIONS.md để gắn OAuth thực hoặc dùng Local Dev Fixture bên dưới khi chạy cục bộ.',
  google_provider_not_enabled:
    'Kết nối Supabase Cloud đã sẵn sàng, nhưng Google OAuth Provider chưa được bật trong Supabase Dashboard (Authentication → Providers → Google). Ngay khi chủ dự án bật Google Client ID & Secret, đăng nhập sẽ mở tức thì không cần deploy lại.',
  oauth_consent_denied: 'Bạn đã hủy cấp quyền đăng nhập Google. Bạn có thể thử lại bất kỳ lúc nào.',
  oauth_start_failed: 'Không thể khởi tạo phiên Google OAuth. Vui lòng kiểm tra cấu hình Provider.',
  oauth_exchange_failed: 'Phiên xác thực PKCE đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại.',
  rate_limited: 'Quá nhiều yêu cầu đăng nhập liên tiếp. Vui lòng đợi 1 phút.',
};

export function LoginClient({
  nextPath,
  errorCode,
  supabaseConfigured,
  devFixtureEnabled,
}: {
  nextPath: string;
  errorCode: string | null;
  supabaseConfigured: boolean;
  devFixtureEnabled: boolean;
}) {
  const { refreshSession } = useFolioApp();
  const [loadingPersona, setLoadingPersona] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const [city, setCity] = useState<LobbyCity>(VIETNAM_CITIES[0]!);
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const weather = useLobbyWeather(city);
  const almanac = useMemo(() => computeVietnamAlmanac(now ?? new Date('2026-12-23T04:00:00Z')), [now]);

  const handleDevPersonaSignIn = async (
    persona: 'owner_admin' | 'member_a' | 'member_b' | 'pending_invitee'
  ) => {
    setLocalError(null);
    setLoadingPersona(persona);
    try {
      const res = await fetch('/api/auth/dev-fixture', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ persona, next: nextPath }),
      });
      const payload = (await res.json()) as { ok?: boolean; redirectTo?: string; error?: string };
      if (!res.ok) {
        setLocalError(payload.error ?? 'Không thể mở phiên kiểm thử.');
        setLoadingPersona(null);
        return;
      }
      await refreshSession();
      window.location.assign(payload.redirectTo || '/today');
    } catch {
      setLocalError('Lỗi kết nối máy chủ cục bộ.');
      setLoadingPersona(null);
    }
  };

  const bannerMessage = (errorCode && ERROR_MESSAGES[errorCode]) || localError;

  return (
    <div className="min-h-screen bg-bg text-ink">
      {/* Top Grand Lobby Status Ribbon */}
      <header className="border-b border-border bg-surface/80 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 lg:px-8">
          <div className="inline-flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-input bg-primary text-sm font-bold text-primary-fg">
              F
            </span>
            <span className="text-base font-semibold tracking-tight text-ink">Folio MT</span>
            <Badge tone="neutral">Cohort Beta</Badge>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
            <span className="inline-flex items-center gap-1.5 rounded-input border border-border bg-bg px-2.5 py-1 font-mono text-ink">
              <Clock className="h-3.5 w-3.5 text-primary" />
              {now ? `${almanac.timeLabelVi} GMT+7` : '—:—:— GMT+7'}
            </span>
            <span className="hidden rounded-input border border-border bg-bg px-2.5 py-1 sm:inline-block">
              {now ? almanac.dateLabelVi : 'Lịch Việt Nam'} ·{' '}
              <strong className="text-ink">{almanac.dayCanChi}</strong>
            </span>
            <Badge tone={almanac.isAuspiciousNow ? 'success' : 'neutral'}>
              {city.name}: {weather.tempC !== null ? `${weather.tempC}°C` : '—'}
            </Badge>
          </div>
        </div>
      </header>

      {/* Main Split Grand Lobby */}
      <main className="mx-auto grid max-w-7xl grid-cols-1 items-start gap-8 px-4 py-8 lg:grid-cols-12 lg:px-8">
        {/* Left Column: 3D Celestial Orrery Hero (7 cols) */}
        <section className="space-y-4 lg:col-span-7">
          <h1 className="text-xl font-semibold leading-snug tracking-tight text-ink sm:text-2xl">
            Không gian ôn luyện Management Trainee, Aptitude Test &amp; Business Case có cấu trúc.
          </h1>

          <Lobby3DSphere
            weatherMood={weather.mood}
            cityName={city.name}
            tempC={weather.tempC}
            dayCanChi={almanac.dayCanChi}
            currentHourBranch={almanac.currentHourBranch}
            isAuspiciousNow={almanac.isAuspiciousNow}
          />
        </section>

        {/* Right Column: Google Sign-In + Weather, Giờ Hoàng Đạo & Tử vi (5 cols) */}
        <section className="space-y-4 lg:col-span-5">
          <Panel className="p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-ink">Đăng nhập tài khoản</h2>
              <Badge tone={supabaseConfigured ? 'success' : 'neutral'}>
                {supabaseConfigured ? 'Google OAuth Ready' : 'Cloud OAuth Pending'}
              </Badge>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">
              Sử dụng tài khoản Google cá nhân (chỉ yêu cầu phạm vi tối thiểu{' '}
              <code className="font-mono">openid email profile</code>, không yêu cầu quyền đọc
              Google Drive của người học).
            </p>

            {bannerMessage ? (
              <div
                role="alert"
                className="mt-3 rounded-input border border-danger/30 bg-danger-subtle px-3 py-2.5 text-xs leading-relaxed text-danger"
              >
                {bannerMessage}
              </div>
            ) : null}

            <div className="mt-4">
              <a
                href={`/api/auth/google?next=${encodeURIComponent(nextPath)}`}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-input bg-primary px-4 py-2.5 text-sm font-medium text-primary-fg transition-colors hover:bg-primary-hover"
              >
                <Lock className="h-4 w-4" />
                <span>Đăng nhập bằng Google</span>
              </a>
            </div>

            <div className="mt-3.5 flex items-start gap-2 rounded-input bg-subtle px-3 py-2 text-xs text-muted">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span>
                Chế độ Beta giới hạn theo lời mời. Người dùng đăng nhập lần đầu cần xác nhận mã mời
                của nhóm trước khi truy cập học liệu.
              </span>
            </div>
          </Panel>

          {/* Live Weather, Giờ Hoàng Đạo & Tử vi Hôm nay */}
          <LobbyAlmanacPanel
            city={city}
            onCityChange={setCity}
            weather={weather}
            almanac={almanac}
          />

          {/* Android APK & iPhone PWA Install Card */}
          <MobileAppInstallCard />

          {/* Clearly separated Non-Production Local Dev Auth Fixture */}
          {devFixtureEnabled ? (
            <div
              data-testid="dev-auth-fixture-panel"
              className="rounded-panel border border-dashed border-warning/50 bg-warning-subtle/60 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-warning">
                  Local Dev Auth Fixture (Non-Prod)
                </span>
                <Badge tone="warning">PostgreSQL RLS Active</Badge>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Tách biệt hoàn toàn với Google OAuth thật và tự động vô hiệu hóa khi{' '}
                <code className="font-mono">NODE_ENV=production</code>. Mỗi danh tính chạy trên
                session riêng với <code className="font-mono">auth.uid()</code> thực trong PostgreSQL.
              </p>
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Button
                  variant="secondary"
                  size="sm"
                  data-testid="dev-login-owner"
                  disabled={loadingPersona !== null}
                  onClick={() => handleDevPersonaSignIn('owner_admin')}
                >
                  {loadingPersona === 'owner_admin' ? 'Đang mở...' : 'Bách (Owner / Admin)'}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  data-testid="dev-login-member-a"
                  disabled={loadingPersona !== null}
                  onClick={() => handleDevPersonaSignIn('member_a')}
                >
                  {loadingPersona === 'member_a' ? 'Đang mở...' : 'Khánh Linh (Member A)'}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  data-testid="dev-login-member-b"
                  disabled={loadingPersona !== null}
                  onClick={() => handleDevPersonaSignIn('member_b')}
                >
                  {loadingPersona === 'member_b' ? 'Đang mở...' : 'Hoàng Minh (Member B)'}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  data-testid="dev-login-pending"
                  disabled={loadingPersona !== null}
                  onClick={() => handleDevPersonaSignIn('pending_invitee')}
                >
                  {loadingPersona === 'pending_invitee' ? 'Đang mở...' : 'Thảo Vy (Chờ mã mời)'}
                </Button>
              </div>
            </div>
          ) : null}
        </section>
      </main>
    </div>
  );
}
