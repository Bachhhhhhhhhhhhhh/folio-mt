import { AppState, type AppStateStatus } from 'react-native';
import * as Linking from 'expo-linking';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// Completes pending system browser OAuth session when returning via deep link
WebBrowser.maybeCompleteAuthSession();

const CHUNK_SIZE = 1800;
const DEV_BEARER_KEY = 'folio.auth.dev_bearer_token';
const DEV_API_URL_KEY = 'folio.auth.dev_api_url';
const THEME_PREF_KEY = 'folio.ui.theme_preference';
const KNOWN_AUTH_KEY_REGISTRY = 'folio.auth.key_registry';

function sanitizeSecureKey(rawKey: string): string {
  return rawKey.replace(/[^A-Za-z0-9._-]/g, '_');
}

async function registerStoredAuthKey(cleanKey: string): Promise<void> {
  try {
    const raw = await SecureStore.getItemAsync(KNOWN_AUTH_KEY_REGISTRY);
    const list: string[] = raw ? (JSON.parse(raw) as string[]) : [];
    if (!list.includes(cleanKey)) {
      list.push(cleanKey);
      await SecureStore.setItemAsync(KNOWN_AUTH_KEY_REGISTRY, JSON.stringify(list));
    }
  } catch {
    // Non-fatal registry update
  }
}

/**
 * Chunked Expo SecureStore adapter for @supabase/supabase-js PKCE tokens & code verifiers.
 * Handles >2KB OAuth session payloads reliably across iOS Keychain and Android Keystore.
 */
export const expoSecureStoreAdapter = {
  async getItem(key: string): Promise<string | null> {
    const cleanKey = sanitizeSecureKey(key);
    try {
      const countRaw = await SecureStore.getItemAsync(`${cleanKey}.__chunks`);
      if (countRaw) {
        const count = Number(countRaw);
        if (Number.isInteger(count) && count > 0) {
          const parts: string[] = [];
          for (let i = 0; i < count; i += 1) {
            const part = await SecureStore.getItemAsync(`${cleanKey}.__chunk_${i}`);
            if (part === null) return null;
            parts.push(part);
          }
          return parts.join('');
        }
      }
      return await SecureStore.getItemAsync(cleanKey);
    } catch {
      return null;
    }
  },

  async setItem(key: string, value: string): Promise<void> {
    const cleanKey = sanitizeSecureKey(key);
    await expoSecureStoreAdapter.removeItem(key);
    await registerStoredAuthKey(cleanKey);

    if (value.length <= CHUNK_SIZE) {
      await SecureStore.setItemAsync(cleanKey, value, {
        keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
      });
      return;
    }

    const chunks: string[] = [];
    for (let offset = 0; offset < value.length; offset += CHUNK_SIZE) {
      chunks.push(value.slice(offset, offset + CHUNK_SIZE));
    }
    await SecureStore.setItemAsync(`${cleanKey}.__chunks`, String(chunks.length), {
      keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
    });
    for (let i = 0; i < chunks.length; i += 1) {
      await SecureStore.setItemAsync(`${cleanKey}.__chunk_${i}`, chunks[i] ?? '', {
        keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
      });
    }
  },

  async removeItem(key: string): Promise<void> {
    const cleanKey = sanitizeSecureKey(key);
    try {
      const countRaw = await SecureStore.getItemAsync(`${cleanKey}.__chunks`);
      if (countRaw) {
        const count = Number(countRaw);
        if (Number.isInteger(count) && count > 0) {
          for (let i = 0; i < count; i += 1) {
            await SecureStore.deleteItemAsync(`${cleanKey}.__chunk_${i}`);
          }
        }
        await SecureStore.deleteItemAsync(`${cleanKey}.__chunks`);
      }
      await SecureStore.deleteItemAsync(cleanKey);
    } catch {
      // Ignore deletion failure for absent key
    }
  },
};

export function isMobileSupabaseConfigured(): boolean {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  return Boolean(url && key && url.startsWith('https://'));
}

export function getDefaultMobileApiBaseUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL?.trim();
  const base = configured && configured.length > 0 ? configured : 'http://localhost:3000';
  return base.replace(/\/+$/, '');
}

let cachedSupabase: SupabaseClient | null = null;
let appStateListenerRegistered = false;

export function getMobileSupabaseClient(): SupabaseClient | null {
  if (!isMobileSupabaseConfigured()) {
    return null;
  }
  if (!cachedSupabase) {
    cachedSupabase = createClient(
      process.env.EXPO_PUBLIC_SUPABASE_URL!,
      process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      {
        auth: {
          storage: expoSecureStoreAdapter,
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false,
          flowType: 'pkce',
        },
      }
    );
  }
  return cachedSupabase;
}

/**
 * Attaches React Native AppState listener so Supabase refreshes JWT tokens automatically
 * while foregrounded and pauses timers when backgrounded.
 */
export function attachSupabaseAppStateLifecycle(): () => void {
  const client = getMobileSupabaseClient();
  if (!client || appStateListenerRegistered) {
    return () => {};
  }

  appStateListenerRegistered = true;
  if (AppState.currentState === 'active') {
    void client.auth.startAutoRefresh();
  }

  const subscription = AppState.addEventListener('change', (nextState: AppStateStatus) => {
    if (nextState === 'active') {
      void client.auth.startAutoRefresh();
    } else {
      void client.auth.stopAutoRefresh();
    }
  });

  return () => {
    appStateListenerRegistered = false;
    subscription.remove();
  };
}

export function getOAuthCallbackRedirectUrl(): string {
  return Linking.createURL('auth/callback', { scheme: 'foliomt' });
}

export function extractOAuthParamsFromUrl(rawUrl: string): {
  code: string | null;
  error: string | null;
  errorDescription: string | null;
} {
  try {
    const parsed = new URL(rawUrl);
    return {
      code: parsed.searchParams.get('code'),
      error: parsed.searchParams.get('error'),
      errorDescription: parsed.searchParams.get('error_description'),
    };
  } catch {
    const queryIndex = rawUrl.indexOf('?');
    if (queryIndex < 0) {
      return { code: null, error: null, errorDescription: null };
    }
    const search = new URLSearchParams(rawUrl.slice(queryIndex + 1).split('#')[0] ?? '');
    return {
      code: search.get('code'),
      error: search.get('error'),
      errorDescription: search.get('error_description'),
    };
  }
}

/**
 * Launches real system browser Google OAuth 2.0 + PKCE flow via expo-web-browser
 * and exchanges the authorization code into Expo SecureStore session tokens.
 */
export async function launchSystemBrowserGooglePkce(): Promise<{
  exchanged: boolean;
  cancelled: boolean;
  errorMessage?: string;
}> {
  const supabase = getMobileSupabaseClient();
  if (!supabase) {
    return {
      exchanged: false,
      cancelled: false,
      errorMessage:
        'Chưa cấu hình EXPO_PUBLIC_SUPABASE_URL và EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY cho đám mây.',
    };
  }

  const redirectTo = getOAuthCallbackRedirectUrl();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      skipBrowserRedirect: true,
      queryParams: {
        access_type: 'offline',
        prompt: 'select_account',
      },
    },
  });

  if (error || !data?.url) {
    return {
      exchanged: false,
      cancelled: false,
      errorMessage: error?.message ?? 'Không thể khởi tạo phiên đăng nhập Google OAuth PKCE.',
    };
  }

  const authResult = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (authResult.type !== 'success' || !authResult.url) {
    return {
      exchanged: false,
      cancelled: true,
    };
  }

  return exchangePkceCallbackUrl(authResult.url);
}

export async function exchangePkceCallbackUrl(callbackUrl: string): Promise<{
  exchanged: boolean;
  cancelled: boolean;
  errorMessage?: string;
}> {
  const supabase = getMobileSupabaseClient();
  if (!supabase) {
    return {
      exchanged: false,
      cancelled: false,
      errorMessage: 'Supabase OAuth client chưa sẵn sàng.',
    };
  }

  const { code, error, errorDescription } = extractOAuthParamsFromUrl(callbackUrl);
  if (error) {
    return {
      exchanged: false,
      cancelled: false,
      errorMessage: errorDescription || error,
    };
  }
  if (!code) {
    return {
      exchanged: false,
      cancelled: false,
      errorMessage: 'Không tìm thấy mã ủy quyền PKCE trong liên kết phản hồi.',
    };
  }

  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) {
    return {
      exchanged: false,
      cancelled: false,
      errorMessage: exchangeError.message,
    };
  }

  return { exchanged: true, cancelled: false };
}

export async function getStoredDevBearerToken(): Promise<string | null> {
  if (!__DEV__) return null;
  return expoSecureStoreAdapter.getItem(DEV_BEARER_KEY);
}

export async function setStoredDevBearerToken(token: string): Promise<void> {
  if (!__DEV__) return;
  await expoSecureStoreAdapter.setItem(DEV_BEARER_KEY, token);
}

export async function getStoredDevApiBaseUrl(): Promise<string | null> {
  if (!__DEV__) return null;
  return expoSecureStoreAdapter.getItem(DEV_API_URL_KEY);
}

export async function setStoredDevApiBaseUrl(url: string): Promise<void> {
  if (!__DEV__) return;
  await expoSecureStoreAdapter.setItem(DEV_API_URL_KEY, url.replace(/\/+$/, ''));
}

export async function getStoredThemePreference(): Promise<'light' | 'dark' | 'system' | null> {
  const val = await expoSecureStoreAdapter.getItem(THEME_PREF_KEY);
  if (val === 'light' || val === 'dark' || val === 'system') {
    return val;
  }
  return null;
}

export async function setStoredThemePreference(pref: 'light' | 'dark' | 'system'): Promise<void> {
  await expoSecureStoreAdapter.setItem(THEME_PREF_KEY, pref);
}

/**
 * Completely wipes all Supabase PKCE tokens, code verifiers, and __DEV__ Bearer credentials
 * from Expo SecureStore upon sign-out or account reset.
 */
export async function wipeAllAuthSecureStore(): Promise<void> {
  await expoSecureStoreAdapter.removeItem(DEV_BEARER_KEY);

  try {
    const raw = await SecureStore.getItemAsync(KNOWN_AUTH_KEY_REGISTRY);
    const list: string[] = raw ? (JSON.parse(raw) as string[]) : [];
    for (const storedKey of list) {
      if (storedKey !== THEME_PREF_KEY && storedKey !== DEV_API_URL_KEY) {
        await expoSecureStoreAdapter.removeItem(storedKey);
      }
    }
    await SecureStore.deleteItemAsync(KNOWN_AUTH_KEY_REGISTRY);
  } catch {
    // Best-effort cleanup
  }
}
