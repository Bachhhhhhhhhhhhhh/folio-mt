import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useColorScheme } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import {
  colorTokens,
  type SemanticColorTokens,
  type SupportedLocale,
  type ThemeMode,
  type ThemePreference,
} from '@folio/design';
import type { FolioUserSession } from '@folio/data';
import { createMobileApi, type DevPersonaId, type MobileApi } from './api';
import {
  attachSupabaseAppStateLifecycle,
  exchangePkceCallbackUrl,
  getDefaultMobileApiBaseUrl,
  getMobileSupabaseClient,
  getStoredDevApiBaseUrl,
  getStoredDevBearerToken,
  getStoredThemePreference,
  isMobileSupabaseConfigured,
  launchSystemBrowserGooglePkce,
  setStoredDevApiBaseUrl,
  setStoredDevBearerToken,
  setStoredThemePreference,
  wipeAllAuthSecureStore,
} from './supabase';

export type AuthStatus = 'loading' | 'unauthenticated' | 'authenticated';

interface MobileAuthContextValue {
  status: AuthStatus;
  session: FolioUserSession | null;
  api: MobileApi;
  apiBaseUrl: string;
  isSupabaseConfigured: boolean;
  themePreference: ThemePreference;
  resolvedTheme: ThemeMode;
  colors: SemanticColorTokens;
  locale: SupportedLocale;
  authError: string | null;
  isSubmittingAuth: boolean;
  clearAuthError: () => void;
  setThemePreferenceLocal: (pref: ThemePreference) => Promise<void>;
  signInWithGooglePkce: () => Promise<boolean>;
  completeOAuthCallbackUrl: (callbackUrl: string) => Promise<boolean>;
  connectLocalDevPersona: (persona: DevPersonaId, customApiBaseUrl?: string) => Promise<boolean>;
  redeemInviteCode: (code: string) => Promise<boolean>;
  refreshSession: () => Promise<FolioUserSession | null>;
  signOut: () => Promise<void>;
}

const MobileAuthContext = createContext<MobileAuthContextValue | null>(null);

export function MobileAuthProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const queryClient = useQueryClient();

  const [status, setStatus] = useState<AuthStatus>('loading');
  const [session, setSession] = useState<FolioUserSession | null>(null);
  const [apiBaseUrl, setApiBaseUrl] = useState<string>(() => getDefaultMobileApiBaseUrl());
  const [themePreference, setThemePreference] = useState<ThemePreference>('system');
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSubmittingAuth, setIsSubmittingAuth] = useState<boolean>(false);

  const activeUserIdRef = useRef<string | null>(null);
  const isSupabaseConfigured = useMemo(() => isMobileSupabaseConfigured(), []);
  const api = useMemo(() => createMobileApi(apiBaseUrl), [apiBaseUrl]);

  const applyAuthenticatedSession = useCallback(
    (nextSession: FolioUserSession | null) => {
      const prevUserId = activeUserIdRef.current;
      const nextUserId = nextSession?.userId ?? null;

      // Strict per-user cache isolation: clear entire TanStack Query cache on sign-out OR account switch
      if (prevUserId && prevUserId !== nextUserId) {
        queryClient.clear();
      }

      activeUserIdRef.current = nextUserId;
      setSession(nextSession);

      if (nextSession) {
        setThemePreference(nextSession.themePreference ?? 'system');
        setStatus('authenticated');
      } else {
        setStatus('unauthenticated');
      }
    },
    [queryClient]
  );

  const hydrateSessionFromSources = useCallback(
    async (overrideBaseUrl?: string): Promise<FolioUserSession | null> => {
      const clientApi = overrideBaseUrl ? createMobileApi(overrideBaseUrl) : api;

      // 1. Check Supabase PKCE session in SecureStore when cloud credentials are configured
      const supabase = getMobileSupabaseClient();
      if (supabase) {
        const { data } = await supabase.auth.getUser();
        if (data?.user?.email) {
          try {
            const backendSessionRes = await clientApi.getSession();
            if (backendSessionRes.session) {
              applyAuthenticatedSession(backendSessionRes.session);
              return backendSessionRes.session;
            }
          } catch {
            // Hydrate directly from Supabase RLS profile + membership tables when backend is separate
          }

          const [profRes, memRes] = await Promise.all([
            supabase
              .from('profiles')
              .select('display_name, locale, timezone, theme_preference, onboarding_completed')
              .eq('id', data.user.id)
              .maybeSingle(),
            supabase
              .from('app_memberships')
              .select('role, status')
              .eq('user_id', data.user.id)
              .maybeSingle(),
          ]);

          const sbSession: FolioUserSession = {
            userId: data.user.id,
            email: data.user.email.toLowerCase(),
            displayName:
              (profRes.data?.display_name as string | undefined) ??
              (data.user.user_metadata?.full_name as string | undefined) ??
              data.user.email.split('@')[0] ??
              'Ứng viên MT',
            role: (memRes.data?.role as 'member' | 'admin' | undefined) ?? 'member',
            membershipStatus:
              (memRes.data?.status as 'pending' | 'active' | 'revoked' | undefined) ?? 'pending',
            locale: (profRes.data?.locale as 'vi' | 'en' | undefined) ?? 'vi',
            timezone: (profRes.data?.timezone as string | undefined) ?? 'Asia/Ho_Chi_Minh',
            themePreference:
              (profRes.data?.theme_preference as ThemePreference | undefined) ?? 'system',
            onboardingCompleted: Boolean(profRes.data?.onboarding_completed),
            authMode: 'supabase_google_oauth',
          };

          applyAuthenticatedSession(sbSession);
          return sbSession;
        }
      }

      // 2. In __DEV__, check stored local Next.js PostgreSQL RLS Bearer token
      if (__DEV__) {
        const storedBearer = await getStoredDevBearerToken();
        if (storedBearer) {
          try {
            const res = await clientApi.getSession();
            if (res.session) {
              applyAuthenticatedSession(res.session);
              return res.session;
            }
          } catch {
            // Local dev server offline or token expired
          }
        }
      }

      applyAuthenticatedSession(null);
      return null;
    },
    [api, applyAuthenticatedSession]
  );

  useEffect(() => {
    const detachLifecycle = attachSupabaseAppStateLifecycle();
    const supabase = getMobileSupabaseClient();
    const authSub = supabase?.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        queryClient.clear();
        applyAuthenticatedSession(null);
      } else if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        void hydrateSessionFromSources();
      }
    });

    let mounted = true;
    void (async () => {
      const [storedTheme, storedDevUrl] = await Promise.all([
        getStoredThemePreference(),
        getStoredDevApiBaseUrl(),
      ]);
      if (!mounted) return;
      if (storedTheme) {
        setThemePreference(storedTheme);
      }
      const effectiveUrl = storedDevUrl || getDefaultMobileApiBaseUrl();
      if (storedDevUrl) {
        setApiBaseUrl(storedDevUrl);
      }
      await hydrateSessionFromSources(effectiveUrl);
    })();

    return () => {
      mounted = false;
      detachLifecycle();
      authSub?.data.subscription.unsubscribe();
    };
  }, [applyAuthenticatedSession, hydrateSessionFromSources, queryClient]);

  const setThemePreferenceLocal = useCallback(async (pref: ThemePreference) => {
    setThemePreference(pref);
    await setStoredThemePreference(pref);
  }, []);

  const signInWithGooglePkce = useCallback(async (): Promise<boolean> => {
    setAuthError(null);
    setIsSubmittingAuth(true);
    try {
      const result = await launchSystemBrowserGooglePkce();
      if (result.cancelled) {
        return false;
      }
      if (!result.exchanged) {
        setAuthError(result.errorMessage ?? 'Đăng nhập Google OAuth không thành công.');
        return false;
      }
      const hydrated = await hydrateSessionFromSources();
      return Boolean(hydrated);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Không thể hoàn tất đăng nhập Google OAuth PKCE.'
      );
      return false;
    } finally {
      setIsSubmittingAuth(false);
    }
  }, [hydrateSessionFromSources]);

  const completeOAuthCallbackUrl = useCallback(
    async (callbackUrl: string): Promise<boolean> => {
      setAuthError(null);
      setIsSubmittingAuth(true);
      try {
        const result = await exchangePkceCallbackUrl(callbackUrl);
        if (!result.exchanged) {
          setAuthError(result.errorMessage ?? 'Không thể xác thực mã PKCE từ trình duyệt.');
          return false;
        }
        const hydrated = await hydrateSessionFromSources();
        return Boolean(hydrated);
      } catch (err) {
        setAuthError(
          err instanceof Error ? err.message : 'Lỗi xử lý liên kết phản hồi OAuth.'
        );
        return false;
      } finally {
        setIsSubmittingAuth(false);
      }
    },
    [hydrateSessionFromSources]
  );

  const connectLocalDevPersona = useCallback(
    async (persona: DevPersonaId, customApiBaseUrl?: string): Promise<boolean> => {
      if (!__DEV__) {
        setAuthError('Chế độ đồng bộ cục bộ chỉ khả dụng trong môi trường __DEV__.');
        return false;
      }
      setAuthError(null);
      setIsSubmittingAuth(true);
      try {
        const targetUrl = (customApiBaseUrl?.trim() || apiBaseUrl).replace(/\/+$/, '');
        const targetApi = createMobileApi(targetUrl);
        const fixture = await targetApi.requestDevFixtureToken(persona);
        if (!fixture.token) {
          throw new Error('Máy chủ cục bộ không trả về Bearer token hợp lệ.');
        }

        // Wipe previous cache & credentials before switching persona
        queryClient.clear();
        await wipeAllAuthSecureStore();
        await setStoredDevApiBaseUrl(targetUrl);
        await setStoredDevBearerToken(fixture.token);
        setApiBaseUrl(targetUrl);

        const hydrated = await hydrateSessionFromSources(targetUrl);
        if (!hydrated) {
          throw new Error('Đã nhận token nhưng không thể tải phiên PostgreSQL RLS.');
        }
        return true;
      } catch (err) {
        const detail =
          err instanceof Error
            ? err.message
            : 'Không thể kết nối API cục bộ.';
        setAuthError(
          `Không thể kết nối máy chủ cục bộ (${customApiBaseUrl || apiBaseUrl}): ${detail}. Hãy chắc chắn ứng dụng web đang chạy (pnpm --filter @folio/web dev).`
        );
        return false;
      } finally {
        setIsSubmittingAuth(false);
      }
    },
    [apiBaseUrl, hydrateSessionFromSources, queryClient]
  );

  const redeemInviteCode = useCallback(
    async (code: string): Promise<boolean> => {
      setAuthError(null);
      setIsSubmittingAuth(true);
      try {
        await api.redeemInvitation(code.trim());
        await hydrateSessionFromSources();
        return true;
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Mã mời không hợp lệ.');
        return false;
      } finally {
        setIsSubmittingAuth(false);
      }
    },
    [api, hydrateSessionFromSources]
  );

  const signOut = useCallback(async () => {
    setIsSubmittingAuth(true);
    try {
      const supabase = getMobileSupabaseClient();
      if (supabase) {
        await supabase.auth.signOut().catch(() => {});
      }
      await api.logoutBackendSession();
    } finally {
      await wipeAllAuthSecureStore();
      queryClient.clear();
      activeUserIdRef.current = null;
      setSession(null);
      setAuthError(null);
      setStatus('unauthenticated');
      setIsSubmittingAuth(false);
    }
  }, [api, queryClient]);

  const resolvedTheme: ThemeMode = useMemo(() => {
    if (themePreference === 'light' || themePreference === 'dark') {
      return themePreference;
    }
    return systemScheme === 'dark' ? 'dark' : 'light';
  }, [systemScheme, themePreference]);

  const colors = useMemo(() => colorTokens[resolvedTheme], [resolvedTheme]);
  const locale: SupportedLocale = session?.locale === 'en' ? 'en' : 'vi';

  const value = useMemo<MobileAuthContextValue>(
    () => ({
      status,
      session,
      api,
      apiBaseUrl,
      isSupabaseConfigured,
      themePreference,
      resolvedTheme,
      colors,
      locale,
      authError,
      isSubmittingAuth,
      clearAuthError: () => setAuthError(null),
      setThemePreferenceLocal,
      signInWithGooglePkce,
      completeOAuthCallbackUrl,
      connectLocalDevPersona,
      redeemInviteCode,
      refreshSession: () => hydrateSessionFromSources(),
      signOut,
    }),
    [
      status,
      session,
      api,
      apiBaseUrl,
      isSupabaseConfigured,
      themePreference,
      resolvedTheme,
      colors,
      locale,
      authError,
      isSubmittingAuth,
      setThemePreferenceLocal,
      signInWithGooglePkce,
      completeOAuthCallbackUrl,
      connectLocalDevPersona,
      redeemInviteCode,
      hydrateSessionFromSources,
      signOut,
    ]
  );

  return <MobileAuthContext.Provider value={value}>{children}</MobileAuthContext.Provider>;
}

export function useMobileAuth(): MobileAuthContextValue {
  const ctx = useContext(MobileAuthContext);
  if (!ctx) {
    throw new Error('useMobileAuth must be used inside MobileAuthProvider');
  }
  return ctx;
}
