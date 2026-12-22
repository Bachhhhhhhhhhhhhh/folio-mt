/**
 * Client-safe query keys & typed API client shared across Next.js Web and Expo Mobile.
 * IMPORTANT: Never import server modules or secret env vars in this file.
 */

export const folioQueryKeys = {
  userRoot: (userId: string) => ['folio', userId] as const,
  today: (userId: string) => ['folio', userId, 'today'] as const,
  roadmap: (userId: string) => ['folio', userId, 'roadmap'] as const,
  library: (userId: string, filters?: Record<string, string>) =>
    ['folio', userId, 'library', filters ?? {}] as const,
  document: (userId: string, docId: string) => ['folio', userId, 'document', docId] as const,
  aptitudeSets: (userId: string) => ['folio', userId, 'aptitude-sets'] as const,
  aptitudeAttempt: (userId: string, attemptId: string) =>
    ['folio', userId, 'aptitude-attempt', attemptId] as const,
  cases: (userId: string, category?: string) =>
    ['folio', userId, 'cases', category ?? 'all'] as const,
  caseDetail: (userId: string, caseId: string) => ['folio', userId, 'case', caseId] as const,
  interview: (userId: string) => ['folio', userId, 'interview'] as const,
  applications: (userId: string) => ['folio', userId, 'applications'] as const,
  planner: (userId: string) => ['folio', userId, 'planner'] as const,
  notes: (userId: string) => ['folio', userId, 'notes'] as const,
  flashcards: (userId: string) => ['folio', userId, 'flashcards'] as const,
  insights: (userId: string) => ['folio', userId, 'insights'] as const,
  groups: (userId: string) => ['folio', userId, 'groups'] as const,
  settings: (userId: string) => ['folio', userId, 'settings'] as const,
  adminImports: (userId: string) => ['folio', userId, 'admin-imports'] as const,
};

export interface FolioUserSession {
  userId: string;
  email: string;
  displayName: string;
  role: 'member' | 'admin';
  membershipStatus: 'pending' | 'active' | 'revoked';
  locale: 'vi' | 'en';
  timezone: string;
  themePreference: 'light' | 'dark' | 'system';
  onboardingCompleted: boolean;
  authMode: 'supabase_google_oauth' | 'dev_local_fixture';
}

export interface ApiClientConfig {
  baseUrl: string;
  getHeaders?: () => Promise<Record<string, string>> | Record<string, string>;
}

export function createFolioApiClient(config: ApiClientConfig) {
  async function request<T>(path: string, init?: RequestInit): Promise<T> {
    const extraHeaders = (await config.getHeaders?.()) ?? {};
    const res = await fetch(`${config.baseUrl}${path}`, {
      ...init,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...extraHeaders,
        ...(init?.headers ?? {}),
      },
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = (payload as { error?: string })?.error ?? `HTTP_${res.status}`;
      throw new Error(msg);
    }
    return payload as T;
  }

  return {
    getSession: () => request<{ session: FolioUserSession | null }>('/api/auth/session'),
    getToday: () => request<Record<string, unknown>>('/api/today'),
    getRoadmap: () => request<Record<string, unknown>>('/api/roadmap'),
    saveGoal: (body: unknown) =>
      request<Record<string, unknown>>('/api/roadmap', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    getLibrary: (q = '') =>
      request<{ documents: Array<Record<string, unknown>> }>(
        `/api/library${q ? `?q=${encodeURIComponent(q)}` : ''}`
      ),
    getApplications: () =>
      request<{
        programs: Array<Record<string, unknown>>;
        applications: Array<Record<string, unknown>>;
      }>('/api/applications'),
    upsertApplication: (body: unknown) =>
      request<Record<string, unknown>>('/api/applications', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    getAptitude: () => request<Record<string, unknown>>('/api/aptitude'),
    getCases: () => request<Record<string, unknown>>('/api/cases'),
  };
}
