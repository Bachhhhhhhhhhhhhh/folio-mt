'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { FolioUserSession } from '@folio/data';
import type { SupportedLocale, ThemePreference } from '@folio/design';

interface AppContextValue {
  session: FolioUserSession | null;
  setSession: (next: FolioUserSession | null) => void;
  locale: SupportedLocale;
  setLocale: (loc: SupportedLocale) => void;
  themePreference: ThemePreference;
  setThemePreference: (pref: ThemePreference) => void;
  isOffline: boolean;
  clearUserCacheAndSignOut: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function useFolioApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useFolioApp must be used inside FolioProviders');
  return ctx;
}

function applyDomTheme(pref: ThemePreference) {
  if (typeof document === 'undefined') return;
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  const resolved = pref === 'system' ? (prefersDark ? 'dark' : 'light') : pref;
  document.documentElement.setAttribute('data-theme', resolved);
}

/**
 * Purges user-namespaced offline drafts belonging to previous user on logout/switch
 */
export function purgeUserOfflineNamespace(userId?: string | null) {
  if (typeof window === 'undefined') return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (!k) continue;
      if (userId ? k.startsWith(`folio_draft:${userId}:`) : k.startsWith('folio_draft:')) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      window.localStorage.removeItem(k);
    }
  } catch {
    // Ignore storage quota/privacy mode errors
  }
}

export function FolioProviders({
  initialSession,
  children,
}: {
  initialSession: FolioUserSession | null;
  children: React.ReactNode;
}) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60_000,
            gcTime: 10 * 60_000,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      })
  );

  const [session, setSessionState] = useState<FolioUserSession | null>(initialSession);
  const [locale, setLocale] = useState<SupportedLocale>(initialSession?.locale ?? 'vi');
  const [themePreference, setThemePrefState] = useState<ThemePreference>(
    initialSession?.themePreference ?? 'system'
  );
  const [isOffline, setIsOffline] = useState(false);

  const setSession = useCallback(
    (next: FolioUserSession | null) => {
      setSessionState((prev) => {
        if (prev?.userId && prev.userId !== next?.userId) {
          queryClient.clear();
          purgeUserOfflineNamespace(prev.userId);
        }
        return next;
      });
      if (next) {
        setLocale(next.locale);
        setThemePrefState(next.themePreference);
        applyDomTheme(next.themePreference);
      }
    },
    [queryClient]
  );

  const setThemePreference = useCallback((pref: ThemePreference) => {
    setThemePrefState(pref);
    applyDomTheme(pref);
    try {
      window.localStorage.setItem('folio_theme_pref', pref);
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('folio_theme_pref') as ThemePreference | null;
      const effective = initialSession?.themePreference ?? saved ?? 'system';
      setThemePrefState(effective);
      applyDomTheme(effective);
    } catch {
      applyDomTheme('system');
    }

    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }

    const updateOnline = () => setIsOffline(!navigator.onLine);
    updateOnline();
    window.addEventListener('online', updateOnline);
    window.addEventListener('offline', updateOnline);
    return () => {
      window.removeEventListener('online', updateOnline);
      window.removeEventListener('offline', updateOnline);
    };
  }, [initialSession?.themePreference]);

  const refreshSession = useCallback(async () => {
    const res = await fetch('/api/auth/session', { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as { session: FolioUserSession | null };
      setSession(data.session);
    }
  }, [setSession]);

  const clearUserCacheAndSignOut = useCallback(async () => {
    const oldUid = session?.userId;
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    queryClient.clear();
    purgeUserOfflineNamespace(oldUid);
    setSessionState(null);
    window.location.assign('/login');
  }, [queryClient, session?.userId]);

  const value = useMemo<AppContextValue>(
    () => ({
      session,
      setSession,
      locale,
      setLocale,
      themePreference,
      setThemePreference,
      isOffline,
      clearUserCacheAndSignOut,
      refreshSession,
    }),
    [
      session,
      setSession,
      locale,
      themePreference,
      setThemePreference,
      isOffline,
      clearUserCacheAndSignOut,
      refreshSession,
    ]
  );

  return (
    <QueryClientProvider client={queryClient}>
      <AppContext.Provider value={value}>{children}</AppContext.Provider>
    </QueryClientProvider>
  );
}
