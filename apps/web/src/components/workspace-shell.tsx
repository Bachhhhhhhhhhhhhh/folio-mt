'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BarChart3,
  BookOpen,
  Briefcase,
  Calendar,
  CheckSquare,
  Compass,
  FileCheck2,
  FileText,
  FolderSync,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  Sun,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { t } from '@folio/design';
import { useFolioApp } from './providers';
import { Badge, Button } from './ui';

interface NavItem {
  href: string;
  labelKey: Parameters<typeof t>[1];
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
}

const DESKTOP_NAV_GROUPS: Array<{ headingVi: string; headingEn: string; items: NavItem[] }> = [
  {
    headingVi: 'Trọng tâm',
    headingEn: 'Focus',
    items: [
      { href: '/today', labelKey: 'nav.today', icon: Compass },
      { href: '/roadmap', labelKey: 'nav.roadmap', icon: CheckSquare },
      { href: '/planner', labelKey: 'nav.planner', icon: Calendar },
    ],
  },
  {
    headingVi: 'Học liệu & Luyện thi',
    headingEn: 'Study & Practice',
    items: [
      { href: '/library', labelKey: 'nav.library', icon: BookOpen },
      { href: '/aptitude', labelKey: 'nav.aptitude', icon: FileCheck2 },
      { href: '/cases', labelKey: 'nav.cases', icon: Briefcase },
      { href: '/interview', labelKey: 'nav.interview', icon: Users },
      { href: '/notes', labelKey: 'nav.notes', icon: FileText },
    ],
  },
  {
    headingVi: 'Ứng tuyển & Nhóm',
    headingEn: 'Applications & Cohort',
    items: [
      { href: '/applications', labelKey: 'nav.applications', icon: Briefcase },
      { href: '/insights', labelKey: 'nav.insights', icon: BarChart3 },
      { href: '/groups', labelKey: 'nav.groups', icon: Users },
      { href: '/settings', labelKey: 'nav.settings', icon: Settings },
      { href: '/admin/imports', labelKey: 'nav.adminImports', icon: FolderSync, adminOnly: true },
    ],
  },
];

const MOBILE_BOTTOM_TABS = [
  {
    href: '/today',
    labelKey: 'nav.today' as const,
    icon: Compass,
    matches: ['/today', '/planner'],
  },
  {
    href: '/library',
    labelKey: 'mobile.learn' as const,
    icon: BookOpen,
    matches: ['/roadmap', '/library', '/notes'],
  },
  {
    href: '/aptitude',
    labelKey: 'mobile.practice' as const,
    icon: FileCheck2,
    matches: ['/aptitude', '/cases', '/interview'],
  },
  {
    href: '/applications',
    labelKey: 'mobile.tracker' as const,
    icon: Briefcase,
    matches: ['/applications'],
  },
  {
    href: '/settings',
    labelKey: 'mobile.more' as const,
    icon: Settings,
    matches: ['/settings', '/groups', '/insights', '/admin'],
  },
];

export function WorkspaceShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    session,
    locale,
    setLocale,
    themePreference,
    setThemePreference,
    isOffline,
    clearUserCacheAndSignOut,
  } = useFolioApp();

  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [navigatingTo, setNavigatingTo] = useState<string | null>(null);

  useEffect(() => {
    setNavigatingTo(null);
  }, [pathname]);

  const startNav = (href: string) => {
    if (href !== pathname) {
      setNavigatingTo(href);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setCmdOpen(false);
        setDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  if (!session || pathname === '/login') {
    return <>{children}</>;
  }

  const allQuickLinks = DESKTOP_NAV_GROUPS.flatMap((g) => g.items).filter(
    (item) => !item.adminOnly || session.role === 'admin'
  );
  const filteredQuickLinks = allQuickLinks.filter((item) =>
    t(locale, item.labelKey).toLowerCase().includes(cmdQuery.toLowerCase())
  );

  // Mobile sub-navigation switcher for grouped hubs (Learn / Practice / More)
  const learnGroup = ['/roadmap', '/library', '/notes'];
  const practiceGroup = ['/aptitude', '/cases', '/interview'];
  const moreGroup = ['/settings', '/insights', '/groups'];

  const activeMobileSubTabs = learnGroup.some((p) => pathname.startsWith(p))
    ? [
        { href: '/roadmap', label: t(locale, 'nav.roadmap') },
        { href: '/library', label: t(locale, 'nav.library') },
        { href: '/notes', label: t(locale, 'nav.notes') },
      ]
    : practiceGroup.some((p) => pathname.startsWith(p))
      ? [
          { href: '/aptitude', label: t(locale, 'nav.aptitude') },
          { href: '/cases', label: t(locale, 'nav.cases') },
          { href: '/interview', label: t(locale, 'nav.interview') },
        ]
      : moreGroup.some((p) => pathname.startsWith(p)) || pathname.startsWith('/admin')
        ? [
            { href: '/insights', label: t(locale, 'nav.insights') },
            { href: '/groups', label: t(locale, 'nav.groups') },
            { href: '/settings', label: t(locale, 'nav.settings') },
            ...(session.role === 'admin'
              ? [{ href: '/admin/imports', label: t(locale, 'nav.adminImports') }]
              : []),
          ]
        : pathname === '/today' || pathname === '/planner'
          ? [
              { href: '/today', label: t(locale, 'nav.today') },
              { href: '/planner', label: t(locale, 'nav.planner') },
            ]
          : [];

  return (
    <div className="min-h-screen bg-bg text-ink">
      {/* Instant Top Route Progress Bar (0ms click feedback) */}
      {navigatingTo ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[2.5px] overflow-hidden bg-primary/15"
        >
          <div className="folio-nav-bar h-full w-1/2 rounded-full bg-primary" />
        </div>
      ) : null}

      {/* Offline unobtrusive banner */}
      {isOffline ? (
        <div
          role="status"
          className="flex items-center justify-center gap-2 border-b border-warning/30 bg-warning-subtle px-4 py-1.5 text-xs font-medium text-warning"
        >
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          <span>{t(locale, 'common.offline')}</span>
        </div>
      ) : null}

      <div className="flex min-h-screen">
        {/* Desktop Sidebar (>= 1024px) */}
        <aside
          aria-label="Điều hướng chính"
          className={`hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:shrink-0 lg:flex-col lg:border-r lg:border-border lg:bg-surface transition-[width] duration-150 ${
            collapsed ? 'lg:w-[68px]' : 'lg:w-[238px]'
          }`}
        >
          <div className="flex h-14 items-center justify-between border-b border-border px-4">
            <Link
              href="/today"
              prefetch={false}
              className="flex items-center gap-2.5 font-semibold tracking-tight text-ink"
            >
              <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-input bg-primary text-xs font-bold text-primary-fg">
                F
              </span>
              {!collapsed ? <span className="truncate">Folio MT</span> : null}
            </Link>
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              aria-label={collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-input text-muted hover:bg-subtle hover:text-ink"
            >
              <Menu className="h-4 w-4" />
            </button>
          </div>

          <nav className="flex-1 space-y-5 overflow-y-auto px-2.5 py-4">
            {DESKTOP_NAV_GROUPS.map((group) => {
              const visibleItems = group.items.filter(
                (i) => !i.adminOnly || session.role === 'admin'
              );
              return (
                <div key={group.headingVi} className="space-y-1">
                  {!collapsed ? (
                    <p className="px-2.5 pb-1 text-[11px] font-medium uppercase tracking-wider text-muted">
                      {locale === 'en' ? group.headingEn : group.headingVi}
                    </p>
                  ) : null}
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    const active =
                      pathname === item.href || pathname.startsWith(`${item.href}/`);
                    const label = t(locale, item.labelKey);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        prefetch={false}
                        onClick={() => startNav(item.href)}
                        title={collapsed ? label : undefined}
                        className={`relative flex min-h-[38px] items-center gap-2.5 rounded-input px-2.5 py-1.5 text-sm transition-all duration-150 active:scale-[0.985] ${
                          active
                            ? 'bg-accent font-semibold text-ink shadow-xs before:absolute before:bottom-1.5 before:left-0 before:top-1.5 before:w-[3px] before:rounded-full before:bg-primary'
                            : 'text-muted hover:bg-subtle hover:text-ink'
                        }`}
                      >
                        <Icon
                          className={`h-4 w-4 shrink-0 transition-colors ${
                            active ? 'text-primary' : ''
                          }`}
                        />
                        {!collapsed ? <span className="truncate">{label}</span> : null}
                      </Link>
                    );
                  })}
                </div>
              );
            })}
          </nav>

          {!collapsed ? (
            <div className="border-t border-border p-3 text-xs text-muted">
              <div className="truncate font-medium text-ink">{session.displayName}</div>
              <div className="mt-0.5 flex items-center justify-between gap-2">
                <span className="truncate">{session.role === 'admin' ? 'Admin' : 'Cohort Member'}</span>
                {session.authMode === 'dev_local_fixture' ? (
                  <Badge tone="warning" title="Phiên kiểm thử cục bộ, tách biệt hoàn toàn với Production">
                    Local Dev
                  </Badge>
                ) : null}
              </div>
            </div>
          ) : null}
        </aside>

        {/* Main Flexible Workspace Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Topbar */}
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-border bg-surface/95 px-3 backdrop-blur-sm sm:px-6">
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Mở danh mục điều hướng"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-input text-muted hover:bg-subtle hover:text-ink md:inline-flex lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <Link
                href="/today"
                prefetch={false}
                className="flex shrink-0 items-center gap-2 font-semibold tracking-tight text-ink lg:hidden"
              >
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-input bg-primary text-xs font-bold text-primary-fg">
                  F
                </span>
                <span className="hidden truncate text-sm min-[380px]:inline">Folio MT</span>
              </Link>
              <span className="hidden text-xs text-muted lg:inline">
                {t(locale, 'common.privateDefault')} · Asia/Ho_Chi_Minh
              </span>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setCmdOpen(true)}
                aria-label="Tìm nhanh trang và công cụ (Ctrl+K)"
                className="inline-flex min-h-[38px] items-center gap-2 rounded-input border border-border bg-subtle px-2.5 text-xs text-muted hover:text-ink"
              >
                <Search className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Chuyển nhanh...</span>
                <kbd className="hidden rounded border border-border bg-surface px-1.5 py-0.5 text-[10px] sm:inline">
                  Ctrl K
                </kbd>
              </button>

              <button
                type="button"
                onClick={() => setLocale(locale === 'vi' ? 'en' : 'vi')}
                aria-label="Chuyển ngôn ngữ giao diện VI/EN"
                className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-input border border-border bg-surface px-2 text-xs font-medium text-ink hover:bg-subtle"
              >
                {locale.toUpperCase()}
              </button>

              <button
                type="button"
                onClick={() =>
                  setThemePreference(themePreference === 'dark' ? 'light' : 'dark')
                }
                aria-label="Chuyển chế độ giao diện Sáng / Tối"
                className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-input border border-border bg-surface text-ink hover:bg-subtle"
              >
                {themePreference === 'dark' ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </button>

              <button
                type="button"
                onClick={() => clearUserCacheAndSignOut()}
                aria-label={t(locale, 'auth.signOut')}
                title={t(locale, 'auth.signOut')}
                className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-input border border-border bg-surface text-muted hover:bg-danger-subtle hover:text-danger"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </header>

          {/* Mobile Contextual Sub-Tabs (<= 1023px) so all 12 modules are 1 tap away without clutter */}
          {activeMobileSubTabs.length > 1 ? (
            <div className="flex overflow-x-auto border-b border-border bg-surface px-3 py-1.5 lg:hidden">
              <div className="flex items-center gap-1.5">
                {activeMobileSubTabs.map((sub) => {
                  const isCurrent =
                    pathname === sub.href || pathname.startsWith(`${sub.href}/`);
                  return (
                    <Link
                      key={sub.href}
                      href={sub.href}
                      prefetch={false}
                      onClick={() => startNav(sub.href)}
                      className={`inline-flex min-h-[40px] shrink-0 items-center rounded-full px-3.5 text-xs font-medium transition-all duration-150 active:scale-95 sm:min-h-[36px] ${
                        isCurrent
                          ? 'bg-primary text-primary-fg shadow-xs'
                          : 'bg-subtle text-muted hover:text-ink'
                      }`}
                    >
                      {sub.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* Main Content Area with smooth entrance */}
          <main
            key={pathname}
            className="folio-page-enter folio-safe-bottom mx-auto w-full max-w-[1240px] flex-1 px-3.5 py-5 sm:px-6 lg:pb-10 lg:pt-7"
          >
            {children}
          </main>

          {/* Footer independence disclaimer */}
          <footer className="hidden border-t border-border px-6 py-3 text-xs text-muted lg:block">
            {t(locale, 'app.disclaimer')}
          </footer>
        </div>
      </div>

      {/* Tablet/Mobile Slide-Over Drawer */}
      {drawerOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Danh mục trang"
          className="fixed inset-0 z-50 flex lg:hidden"
        >
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-border bg-surface p-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <span className="font-semibold text-ink">Folio MT</span>
              <button
                type="button"
                aria-label="Đóng danh mục"
                onClick={() => setDrawerOpen(false)}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-input text-muted hover:bg-subtle"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-3 flex-1 space-y-1 overflow-y-auto">
              {allQuickLinks.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch={false}
                    onClick={() => setDrawerOpen(false)}
                    className={`flex min-h-[44px] items-center gap-3 rounded-input px-3 text-sm ${
                      active ? 'bg-accent font-medium text-ink' : 'text-muted hover:bg-subtle'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{t(locale, item.labelKey)}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}

      {/* Mobile Bottom Navigation (<= 767px, frosted glass native feel, >= 44x44px touch targets) */}
      <nav
        aria-label="Điều hướng di động"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border/80 bg-surface/90 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur-md md:hidden"
      >
        <div className="grid grid-cols-5 px-1 py-1">
          {MOBILE_BOTTOM_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = tab.matches.some(
              (m) => pathname === m || pathname.startsWith(`${m}/`)
            );
            return (
              <Link
                key={tab.href}
                href={tab.href}
                prefetch={false}
                onClick={() => startNav(tab.href)}
                className={`flex min-h-[50px] min-w-[44px] flex-col items-center justify-center gap-0.5 rounded-input px-1 py-1 text-[11px] transition-all duration-150 active:scale-95 ${
                  active ? 'font-semibold text-primary' : 'text-muted hover:text-ink'
                }`}
              >
                <span
                  className={`inline-flex h-7 w-11 items-center justify-center rounded-full transition-colors ${
                    active ? 'bg-accent text-primary' : ''
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                </span>
                <span className="max-w-full truncate">{t(locale, tab.labelKey)}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Command Palette (Ctrl/Cmd + K) */}
      {cmdOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Chuyển nhanh phân hệ"
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 p-4 pt-20 backdrop-blur-[2px]"
          onClick={() => setCmdOpen(false)}
        >
          <div
            className="folio-float folio-page-enter w-full max-w-md rounded-panel border border-border bg-surface p-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 border-b border-border pb-2">
              <Search className="h-4 w-4 text-primary" />
              <input
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && filteredQuickLinks[0]) {
                    const target = filteredQuickLinks[0].href;
                    setCmdOpen(false);
                    setCmdQuery('');
                    startNav(target);
                    router.push(target);
                  }
                }}
                placeholder="Gõ tên trang rồi nhấn Enter (Thư viện, Case Lab, Phân tích...)"
                className="w-full bg-transparent py-1 text-sm text-ink focus:shadow-none focus:outline-none"
              />
              <Button variant="ghost" size="sm" onClick={() => setCmdOpen(false)}>
                Esc
              </Button>
            </div>
            <div className="mt-2 max-h-72 space-y-1 overflow-y-auto">
              {filteredQuickLinks.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.href}
                    type="button"
                    onClick={() => {
                      setCmdOpen(false);
                      setCmdQuery('');
                      startNav(item.href);
                      router.push(item.href);
                    }}
                    className={`flex min-h-[42px] w-full items-center justify-between gap-3 rounded-input px-3 text-left text-sm text-ink transition-colors ${
                      idx === 0 && cmdQuery.trim()
                        ? 'bg-accent font-medium'
                        : 'hover:bg-subtle'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="h-4 w-4 text-primary" />
                      <span>{t(locale, item.labelKey)}</span>
                    </span>
                    {idx === 0 && cmdQuery.trim() ? (
                      <kbd className="rounded border border-border bg-surface px-1.5 py-0.5 text-[10px] text-muted">
                        Enter
                      </kbd>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
