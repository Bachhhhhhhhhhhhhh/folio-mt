import { createFolioApiClient, type FolioUserSession } from '@folio/data';
import type { GradedQuestionItem, SrsRating } from '@folio/domain';
import {
  getDefaultMobileApiBaseUrl,
  getMobileSupabaseClient,
  getStoredDevBearerToken,
} from './supabase';

export type DevPersonaId = 'owner_admin' | 'member_a' | 'member_b' | 'pending_invitee';

export interface TodayDashboardResponse {
  goal: {
    id: string;
    custom_target_label: string | null;
    target_date: string | null;
    daily_minutes: number;
    focus_round: number;
    preferred_tracks: string[];
  } | null;
  primaryAction: {
    label: string;
    title: string;
    subtitle: string;
    href: string;
    kind: string;
  };
  rounds: Array<{
    roundNumber: 1 | 2 | 3 | 4;
    code: string;
    titleVi: string;
    titleEn: string;
    subtitleVi: string;
    coreSkills: string[];
    progress: {
      roundNumber: 1 | 2 | 3 | 4;
      completedItems: number;
      totalItems: number;
      percent: number;
      status: 'not_started' | 'in_progress' | 'completed';
    };
  }>;
  todayTasks: Array<{
    id: string;
    title: string;
    round_number: number;
    skill_tag: string;
    status: 'todo' | 'in_progress' | 'done';
    due_date: string | null;
    estimated_minutes: number;
    linked_route: string | null;
  }>;
  completedTasksCount: number;
  studySummary: {
    todayMinutes: number;
    weekMinutes: number;
    recordedSessionsCount: number;
    dueFlashcardsCount: number;
  };
  trackedDeadlines: Array<{
    id: string;
    status: string;
    priority: string;
    personal_deadline: string | null;
    program_name: string;
    company_name: string;
    official_deadline_text: string | null;
    verification_status: string;
  }>;
}

export interface RoadmapTaskRow {
  id: string;
  title: string;
  description?: string;
  round_number: number;
  skill_tag: string;
  status: 'todo' | 'in_progress' | 'done';
  due_date: string | null;
  estimated_minutes: number;
  linked_route: string | null;
}

export interface RoadmapResponse {
  goal: {
    id: string;
    target_program_ids?: string[];
    custom_target_label: string | null;
    target_date: string | null;
    daily_minutes: number;
    focus_round: number;
    preferred_tracks: string[];
  } | null;
  tasks: RoadmapTaskRow[];
  programs: Array<{
    id: string;
    program_name: string;
    market: string;
    industry: string;
    company_name: string;
    rounds_summary?: string | null;
  }>;
  rounds: TodayDashboardResponse['rounds'];
}

export interface LibraryDocumentSummary {
  id: string;
  slug: string;
  title: string;
  summary: string;
  category: string;
  round_number: number;
  company_tag: string | null;
  difficulty: 'foundation' | 'core' | 'advanced';
  tags: string[];
  mime_type: string;
  page_count: number;
  is_scanned_notice: boolean;
  rights_status: string;
  visibility: string;
  external_drive_url: string | null;
  updated_at: string;
  current_page: number;
  percent_complete: string;
  bookmarked: boolean;
  last_read_at: string | null;
}

export interface LibraryDocumentSection {
  page?: number;
  heading?: string;
  title?: string;
  body_md?: string;
  content_md?: string;
  body?: string;
}

export interface LibraryDocumentDetailResponse {
  document: LibraryDocumentSummary & {
    sections?: LibraryDocumentSection[] | null;
  };
  progress: {
    current_page: number;
    total_pages: number;
    percent_complete: string;
    bookmarked: boolean;
    last_section_title?: string | null;
    last_read_at?: string | null;
  };
  highlights: Array<{
    id: string;
    page_locator: number;
    original_page_label: string | null;
    quote_text: string;
    annotation_note: string;
    color_token: string;
  }>;
}

export interface FlashcardRow {
  id: string;
  deck_name: string;
  front_text: string;
  back_text: string;
  round_number: number;
  ease_factor: string;
  interval_days: number;
  repetitions: number;
  due_at: string;
  last_reviewed_at: string | null;
  is_due: boolean;
}

export interface QuestionSetRow {
  id: string;
  slug: string;
  title: string;
  category: string;
  description: string;
  time_limit_seconds: number;
  question_count: number;
  difficulty: string;
  provenance_label: string;
}

export interface QuizAttemptSummaryRow {
  id: string;
  question_set_id: string;
  title: string;
  category: string;
  mode: 'practice' | 'timed';
  status: 'in_progress' | 'submitted';
  started_at: string;
  deadline_at: string | null;
  submitted_at: string | null;
  score_correct: number | null;
  score_total: number | null;
  accuracy_pct: string | null;
  duration_seconds: number | null;
}

export interface QuizQuestionOption {
  id: string;
  label?: string;
  text: string;
}

export interface QuizAttemptDetailResponse {
  attempt: {
    id: string;
    question_set_id: string;
    mode: 'practice' | 'timed';
    status: 'in_progress' | 'submitted';
    started_at: string;
    deadline_at: string | null;
    submitted_at: string | null;
    draft_answers: Record<string, string>;
    flagged_questions: string[];
    score_correct: number | null;
    score_total: number | null;
    accuracy_pct: string | null;
    duration_seconds: number | null;
    graded_snapshot: { items?: GradedQuestionItem[]; late_past_deadline?: boolean } | null;
  };
  questionSet: QuestionSetRow;
  questions: Array<{
    id: string;
    ordinal: number;
    skill_tag: string;
    prompt_text: string;
    exhibit_table: {
      caption?: string;
      title?: string;
      headers?: string[];
      rows?: Array<Array<string | number>>;
    } | null;
    options: QuizQuestionOption[];
    provenance_note: string | null;
  }>;
  remainingSeconds: number | null;
  skillBreakdown: Array<{
    skillTag: string;
    correct: number;
    total: number;
    accuracyPct: number;
  }>;
}

export interface CaseSummaryRow {
  id: string;
  slug: string;
  title: string;
  category: string;
  industry: string;
  format: string;
  difficulty: string;
  estimated_minutes: number;
  provenance_label: string;
  latest_attempt_id: string | null;
  attempt_status: 'draft' | 'submitted' | null;
  attempt_updated_at: string | null;
}

export interface CaseDetailResponse {
  caseItem: CaseSummaryRow & {
    brief_md: string;
    exhibits: Array<{
      title?: string;
      caption?: string;
      headers?: string[];
      rows?: Array<Array<string | number>>;
      note?: string;
    }> | null;
    rubric_criteria: Array<{
      id?: string;
      key?: string;
      label?: string;
      title?: string;
      description?: string;
    }> | null;
  };
  attempt: {
    id: string;
    mode: 'practice' | 'timed';
    status: 'draft' | 'submitted';
    step_structure_md: string;
    step_sizing_md: string;
    step_analysis_md: string;
    step_recommendation_md: string;
    self_scores: Record<string, number>;
    reflection_note: string;
    revealed_guide?: string | Record<string, unknown> | null;
    updated_at: string;
  } | null;
}

export interface StarStoryRow {
  id: string;
  title: string;
  competency_tags: string[];
  situation_md: string;
  task_md: string;
  action_md: string;
  result_md: string;
  metrics_evidence: string;
  follow_up_qa: string;
  self_rating: number | null;
  version: number;
  updated_at: string;
}

export interface InterviewQuestionRow {
  id: string;
  competency: string;
  round_type: string;
  prompt_vi: string;
  prompt_en: string | null;
  rubric_points: string[] | null;
}

export interface ProgramTrackerRow {
  id: string;
  program_key: string;
  program_name: string;
  cohort: string | null;
  market: string;
  industry: string;
  cycle: string | null;
  program_type: string | null;
  original_open_text: string | null;
  original_deadline_text: string | null;
  original_status_text: string | null;
  start_text: string | null;
  gpa_requirement: string | null;
  functions_tracks: string | null;
  eligibility_notes: string | null;
  opening_date: string | null;
  deadline_date: string | null;
  date_precision: string | null;
  timezone: string | null;
  official_portal_url: string | null;
  source_tab_name: string | null;
  source_reviewed_at: string | null;
  verification_status: string;
  rounds_summary: string | null;
  company_name: string;
  company_slug: string;
  company_overview: string | null;
}

export type PersonalApplicationStatus =
  | 'pinned'
  | 'interested'
  | 'preparing'
  | 'applied'
  | 'assessment'
  | 'interview'
  | 'assessment_centre'
  | 'offer'
  | 'rejected'
  | 'withdrawn';

export interface UserApplicationRow {
  id: string;
  program_id: string;
  status: PersonalApplicationStatus;
  priority: 'high' | 'medium' | 'low';
  target_track: string | null;
  personal_deadline: string | null;
  private_note: string;
  updated_at: string;
}

export interface SettingsResponse {
  profile: {
    id: string;
    email: string;
    display_name: string;
    locale: 'vi' | 'en';
    timezone: string;
    theme_preference: 'light' | 'dark' | 'system';
    onboarding_completed: boolean;
    ai_opt_in: boolean;
    notification_opt_in: boolean;
    updated_at: string;
  };
  runtime: {
    supabaseCloudConnected: boolean;
    aiCoachConfigured: boolean;
    version: string;
  };
}

async function buildMobileAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};

  const supabase = getMobileSupabaseClient();
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    if (data.session?.access_token) {
      headers.Authorization = `Bearer ${data.session.access_token}`;
      return headers;
    }
  }

  const devBearer = __DEV__ ? await getStoredDevBearerToken() : null;
  if (devBearer) {
    headers.Authorization = `Bearer ${devBearer}`;
  }

  return headers;
}

export function createMobileApi(baseUrlInput?: string) {
  const baseUrl = (baseUrlInput?.trim() || getDefaultMobileApiBaseUrl()).replace(/\/+$/, '');
  const sharedClient = createFolioApiClient({
    baseUrl,
    getHeaders: buildMobileAuthHeaders,
  });

  async function authedRequest<T>(path: string, init?: RequestInit): Promise<T> {
    const authHeaders = await buildMobileAuthHeaders();
    const res = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
        ...(init?.headers ?? {}),
      },
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
      const errMsg = (payload as { error?: string })?.error ?? `Lỗi kết nối máy chủ (${res.status})`;
      throw new Error(errMsg);
    }
    return payload as T;
  }

  return {
    baseUrl,
    sharedClient,
    getSession: () =>
      authedRequest<{
        session: FolioUserSession | null;
        capabilities?: {
          supabaseGoogleOAuthConfigured?: boolean;
          devAuthFixtureEnabled?: boolean;
        };
      }>('/api/auth/session'),

    requestDevFixtureToken: (persona: DevPersonaId) =>
      authedRequest<{ ok: boolean; token: string; userId: string }>('/api/auth/dev-fixture', {
        method: 'POST',
        body: JSON.stringify({ persona, next: '/today' }),
      }),

    redeemInvitation: (code: string) =>
      authedRequest<{ ok: boolean }>('/api/invites', {
        method: 'POST',
        body: JSON.stringify({ action: 'redeem', code }),
      }),

    logoutBackendSession: () =>
      authedRequest<{ ok?: boolean }>('/api/auth/logout', { method: 'POST' }).catch(() => ({})),

    getToday: () => authedRequest<TodayDashboardResponse>('/api/today'),

    getRoadmap: () => authedRequest<RoadmapResponse>('/api/roadmap'),

    saveOnboardingGoal: (goal: {
      dailyMinutes: number;
      focusRound: number;
      customTargetLabel?: string | null;
      targetDate?: string | null;
      targetProgramIds?: string[];
      preferredTracks?: string[];
    }) =>
      authedRequest<{ ok: boolean }>('/api/roadmap', {
        method: 'POST',
        body: JSON.stringify({
          action: 'save_goal',
          targetProgramIds: goal.targetProgramIds ?? [],
          customTargetLabel: goal.customTargetLabel || null,
          targetDate: goal.targetDate || null,
          dailyMinutes: goal.dailyMinutes,
          focusRound: goal.focusRound,
          preferredTracks: goal.preferredTracks ?? [],
        }),
      }),

    upsertTask: (task: {
      id?: string;
      title: string;
      description?: string;
      roundNumber: number;
      skillTag?: string;
      status: 'todo' | 'in_progress' | 'done';
      dueDate?: string | null;
      estimatedMinutes?: number;
      linkedRoute?: string | null;
    }) =>
      authedRequest<{ ok: boolean; task: RoadmapTaskRow }>('/api/roadmap', {
        method: 'POST',
        body: JSON.stringify({
          action: 'upsert_task',
          task,
        }),
      }),

    getLibrary: (params?: { round?: number | null; bookmarked?: boolean }) => {
      const qs = new URLSearchParams();
      if (params?.round) qs.set('round', String(params.round));
      if (params?.bookmarked) qs.set('bookmarked', '1');
      const suffix = qs.toString() ? `?${qs.toString()}` : '';
      return authedRequest<{ documents: LibraryDocumentSummary[] }>(`/api/library${suffix}`);
    },

    getDocumentDetail: (docId: string) =>
      authedRequest<LibraryDocumentDetailResponse>(`/api/library/${docId}`),

    saveReadingProgress: (
      docId: string,
      payload: {
        currentPage: number;
        totalPages: number;
        bookmarked?: boolean;
        lastSectionTitle?: string | null;
      }
    ) =>
      authedRequest<{ ok: boolean }>(`/api/library/${docId}`, {
        method: 'POST',
        body: JSON.stringify({
          action: 'save_progress',
          ...payload,
        }),
      }),

    getFlashcards: () => authedRequest<{ flashcards: FlashcardRow[] }>('/api/flashcards'),

    reviewFlashcard: (flashcardId: string, rating: SrsRating) =>
      authedRequest<{ ok: boolean; flashcard: FlashcardRow }>('/api/flashcards', {
        method: 'POST',
        body: JSON.stringify({
          action: 'review',
          flashcardId,
          rating,
        }),
      }),

    createFlashcard: (payload: {
      deckName: string;
      frontText: string;
      backText: string;
      roundNumber: number;
    }) =>
      authedRequest<{ ok: boolean; flashcard: FlashcardRow }>('/api/flashcards', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),

    getAptitude: () =>
      authedRequest<{
        questionSets: QuestionSetRow[];
        attempts: QuizAttemptSummaryRow[];
      }>('/api/aptitude'),

    startQuizAttempt: (questionSetId: string, mode: 'practice' | 'timed') =>
      authedRequest<{ ok: boolean; attempt: { id: string } }>('/api/aptitude', {
        method: 'POST',
        body: JSON.stringify({ questionSetId, mode }),
      }),

    getQuizAttempt: (attemptId: string) =>
      authedRequest<QuizAttemptDetailResponse>(`/api/aptitude/${attemptId}`),

    saveQuizDraft: (
      attemptId: string,
      draftAnswers: Record<string, string>,
      flaggedQuestions: string[]
    ) =>
      authedRequest<{ ok: boolean; remainingSeconds: number | null }>(
        `/api/aptitude/${attemptId}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ draftAnswers, flaggedQuestions }),
        }
      ),

    submitQuizAttempt: (attemptId: string, answers: Record<string, string>) =>
      authedRequest<{ ok: boolean }>(`/api/aptitude/${attemptId}`, {
        method: 'POST',
        body: JSON.stringify({ answers }),
      }),

    getCases: (category?: string) => {
      const qs = category && category !== 'all' ? `?category=${encodeURIComponent(category)}` : '';
      return authedRequest<{
        cases: CaseSummaryRow[];
      }>(`/api/cases${qs}`);
    },

    getCaseDetail: (caseId: string) =>
      authedRequest<CaseDetailResponse>(`/api/cases/${caseId}`),

    saveCaseAttempt: (
      caseId: string,
      payload: {
        id?: string;
        mode?: 'practice' | 'timed';
        stepStructureMd: string;
        stepSizingMd: string;
        stepAnalysisMd: string;
        stepRecommendationMd: string;
        selfScores?: Record<string, number>;
        reflectionNote?: string;
        submitFinal?: boolean;
      }
    ) =>
      authedRequest<{ ok: boolean }>(`/api/cases/${caseId}`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),

    getInterview: () =>
      authedRequest<{
        questions: InterviewQuestionRow[];
        starStories: StarStoryRow[];
      }>('/api/interview'),

    upsertStarStory: (story: {
      id?: string;
      title: string;
      competencyTags: string[];
      situationMd: string;
      taskMd: string;
      actionMd: string;
      resultMd: string;
      metricsEvidence: string;
      followUpQa?: string;
      selfRating?: number | null;
    }) =>
      authedRequest<{ ok: boolean; story: StarStoryRow }>('/api/interview', {
        method: 'POST',
        body: JSON.stringify({ action: 'upsert_star', story }),
      }),

    deleteStarStory: (storyId: string) =>
      authedRequest<{ ok: boolean }>('/api/interview', {
        method: 'POST',
        body: JSON.stringify({ action: 'delete_star', storyId }),
      }),

    getApplications: () =>
      authedRequest<{
        programs: ProgramTrackerRow[];
        applications: UserApplicationRow[];
      }>('/api/applications'),

    upsertApplication: (payload: {
      programId: string;
      status: PersonalApplicationStatus;
      priority?: 'high' | 'medium' | 'low';
      targetTrack?: string | null;
      personalDeadline?: string | null;
      privateNote?: string;
    }) =>
      authedRequest<{ ok: boolean; application: UserApplicationRow }>('/api/applications', {
        method: 'POST',
        body: JSON.stringify({
          programId: payload.programId,
          status: payload.status,
          priority: payload.priority ?? 'medium',
          targetTrack: payload.targetTrack ?? null,
          personalDeadline: payload.personalDeadline || null,
          privateNote: payload.privateNote ?? '',
        }),
      }),

    removeApplication: (programId: string) =>
      authedRequest<{ ok: boolean }>('/api/applications', {
        method: 'POST',
        body: JSON.stringify({ action: 'remove', programId }),
      }),

    getSettings: () => authedRequest<SettingsResponse>('/api/settings'),

    updateSettings: (payload: {
      displayName: string;
      locale: 'vi' | 'en';
      timezone: string;
      themePreference: 'light' | 'dark' | 'system';
    }) =>
      authedRequest<{ ok: boolean }>('/api/settings', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
  };
}

export type MobileApi = ReturnType<typeof createMobileApi>;
