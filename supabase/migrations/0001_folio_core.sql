-- =============================================================================
-- FOLIO MT — CORE POSTGRESQL SCHEMA & ROW-LEVEL SECURITY (0001_folio_core.sql)
-- Compatible 1:1 with Supabase PostgreSQL AND standalone PostgreSQL / PGlite.
-- =============================================================================

-- PostgreSQL 14+ native gen_random_uuid() and sha256(bytea) used for 100% Supabase + PGlite compatibility

-- -----------------------------------------------------------------------------
-- 0. AUTH & ROLES COMPATIBILITY LAYER (No-op on Supabase Cloud, active locally)
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    CREATE ROLE anon NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    CREATE ROLE authenticated NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    CREATE ROLE service_role NOLOGIN BYPASSRLS;
  END IF;
END
$$;

CREATE SCHEMA IF NOT EXISTS private_grading;

DO $compatibility$
BEGIN
  IF to_regnamespace('auth') IS NULL THEN
    EXECUTE 'CREATE SCHEMA auth';
    EXECUTE 'GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role';
  END IF;

  IF to_regclass('auth.users') IS NULL THEN
    EXECUTE $users_table$
    CREATE TABLE auth.users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      email TEXT UNIQUE,
      raw_user_meta_data JSONB NOT NULL DEFAULT '{}'::jsonb,
      email_confirmed_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    $users_table$;
  END IF;

  IF to_regprocedure('auth.uid()') IS NULL THEN
    EXECUTE $definition$
    CREATE FUNCTION auth.uid()
    RETURNS UUID
    LANGUAGE sql
    STABLE
    AS $$
      SELECT COALESCE(
        NULLIF(current_setting('request.jwt.claim.sub', true), ''),
        (NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
      )::uuid;
    $$;
    $definition$;
  END IF;

  IF to_regprocedure('auth.email()') IS NULL THEN
    EXECUTE $definition$
    CREATE FUNCTION auth.email()
    RETURNS TEXT
    LANGUAGE sql
    STABLE
    AS $$
      SELECT COALESCE(
        NULLIF(current_setting('request.jwt.claim.email', true), ''),
        (NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'email')
      );
    $$;
    $definition$;
  END IF;

  IF to_regprocedure('auth.role()') IS NULL THEN
    EXECUTE $definition$
    CREATE FUNCTION auth.role()
    RETURNS TEXT
    LANGUAGE sql
    STABLE
    AS $$
      SELECT COALESCE(
        NULLIF(current_setting('request.jwt.claim.role', true), ''),
        (NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role'),
        current_user
      );
    $$;
    $definition$;
  END IF;
END
$compatibility$;

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
REVOKE ALL ON SCHEMA private_grading FROM PUBLIC, anon, authenticated;
GRANT ALL ON SCHEMA private_grading TO service_role;

-- Helper for Vietnamese unaccented search without requiring unaccent superuser extension
CREATE OR REPLACE FUNCTION public.vn_normalize(input TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
STRICT
SET search_path = public
AS $$
  SELECT lower(
    translate(
      input,
      'àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ',
      'aaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyydAAAAAAAAAAAAAAAAAEEEEEEEEEEEIIIIIOOOOOOOOOOOOOOOOOUUUUUUUUUUUYYYYYD'
    )
  );
$$;

-- Updated_at trigger helper
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- -----------------------------------------------------------------------------
-- 1. PROFILES, INVITE-ONLY MEMBERSHIPS & INVITATIONS
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  display_name TEXT NOT NULL DEFAULT 'Ứng viên MT',
  avatar_url TEXT,
  locale TEXT NOT NULL DEFAULT 'vi' CHECK (locale IN ('vi', 'en')),
  timezone TEXT NOT NULL DEFAULT 'Asia/Ho_Chi_Minh',
  theme_preference TEXT NOT NULL DEFAULT 'system' CHECK (theme_preference IN ('light', 'dark', 'system')),
  onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
  ai_opt_in BOOLEAN NOT NULL DEFAULT FALSE,
  notification_opt_in BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.app_memberships (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('member', 'admin')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('pending', 'active', 'revoked')),
  invited_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash TEXT NOT NULL UNIQUE,
  code_hint TEXT NOT NULL,
  intended_email TEXT,
  granted_role TEXT NOT NULL DEFAULT 'member' CHECK (granted_role IN ('member', 'admin')),
  single_use BOOLEAN NOT NULL DEFAULT TRUE,
  max_uses INT NOT NULL DEFAULT 1 CHECK (max_uses >= 1),
  used_count INT NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  redeemed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Privileged membership check helpers (locked search_path)
CREATE OR REPLACE FUNCTION public.is_active_member()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.app_memberships m
    WHERE m.user_id = auth.uid()
      AND m.status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_app_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.app_memberships m
    WHERE m.user_id = auth.uid()
      AND m.status = 'active'
      AND m.role = 'admin'
  );
$$;

REVOKE ALL ON FUNCTION public.is_active_member() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_active_member() TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.is_app_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_app_admin() TO anon, authenticated, service_role;

-- Safe single-transaction invitation redemption RPC
CREATE OR REPLACE FUNCTION public.redeem_invitation(raw_token TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_email TEXT := lower(COALESCE(auth.email(), ''));
  v_hash TEXT;
  v_inv public.invitations%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'AUTHENTICATION_REQUIRED';
  END IF;

  v_hash := encode(sha256(convert_to(trim(raw_token), 'UTF8')), 'hex');

  SELECT * INTO v_inv
  FROM public.invitations
  WHERE token_hash = v_hash
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'INVITE_INVALID';
  END IF;

  IF v_inv.revoked_at IS NOT NULL THEN
    RAISE EXCEPTION 'INVITE_REVOKED';
  END IF;

  IF v_inv.expires_at <= now() THEN
    RAISE EXCEPTION 'INVITE_EXPIRED';
  END IF;

  IF v_inv.used_count >= v_inv.max_uses THEN
    RAISE EXCEPTION 'INVITE_ALREADY_USED';
  END IF;

  IF v_inv.intended_email IS NOT NULL AND lower(v_inv.intended_email) <> v_email THEN
    RAISE EXCEPTION 'INVITE_EMAIL_MISMATCH';
  END IF;

  UPDATE public.invitations
  SET used_count = used_count + 1,
      redeemed_by = v_uid
  WHERE id = v_inv.id;

  INSERT INTO public.app_memberships (user_id, role, status, invited_by, approved_at)
  VALUES (v_uid, v_inv.granted_role, 'active', v_inv.created_by, now())
  ON CONFLICT (user_id) DO UPDATE
    SET status = 'active',
        role = CASE WHEN public.app_memberships.role = 'admin' THEN 'admin' ELSE EXCLUDED.role END,
        updated_at = now();

  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.redeem_invitation(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.redeem_invitation(TEXT) TO authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 2. COMPANIES, MT PROGRAMS & PERSONAL APPLICATION TRACKER
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  market_focus TEXT NOT NULL DEFAULT 'Việt Nam',
  industry TEXT NOT NULL,
  official_careers_url TEXT,
  overview TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.programs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  program_key TEXT NOT NULL UNIQUE,
  program_name TEXT NOT NULL,
  cohort TEXT NOT NULL DEFAULT '2026–2027',
  market TEXT NOT NULL DEFAULT 'Việt Nam',
  industry TEXT NOT NULL,
  cycle TEXT,
  program_type TEXT NOT NULL DEFAULT 'Management Trainee',
  original_open_text TEXT,
  original_deadline_text TEXT,
  original_status_text TEXT,
  start_text TEXT,
  gpa_requirement TEXT,
  functions_tracks TEXT,
  eligibility_notes TEXT,
  opening_date DATE,
  deadline_date DATE,
  date_precision TEXT NOT NULL DEFAULT 'month_or_text' CHECK (date_precision IN ('exact_date', 'month_only', 'quarter_or_text', 'month_or_text', 'unknown')),
  timezone TEXT NOT NULL DEFAULT 'Asia/Ho_Chi_Minh',
  official_portal_url TEXT,
  source_tab_name TEXT,
  source_reviewed_at DATE,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  verification_status TEXT NOT NULL DEFAULT 'unverified' CHECK (verification_status IN ('verified_open', 'upcoming_window', 'closed_by_deadline', 'needs_reverification', 'unverified')),
  rounds_summary JSONB NOT NULL DEFAULT '[]'::jsonb,
  search_norm TEXT GENERATED ALWAYS AS (
    public.vn_normalize(program_name || ' ' || market || ' ' || industry || ' ' || COALESCE(cohort, ''))
  ) STORED,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_programs_company_cohort ON public.programs(company_id, cohort, market);
CREATE INDEX IF NOT EXISTS idx_programs_deadline ON public.programs(deadline_date);

CREATE TABLE IF NOT EXISTS public.user_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  program_id UUID NOT NULL REFERENCES public.programs(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'interested' CHECK (
    status IN ('pinned', 'interested', 'preparing', 'applied', 'assessment', 'interview', 'assessment_centre', 'offer', 'rejected', 'withdrawn')
  ),
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('high', 'medium', 'low')),
  target_track TEXT,
  personal_deadline DATE,
  reminder_at TIMESTAMPTZ,
  private_note TEXT NOT NULL DEFAULT '',
  timeline_events JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (owner_id, program_id)
);

CREATE INDEX IF NOT EXISTS idx_user_applications_owner ON public.user_applications(owner_id, status);

-- -----------------------------------------------------------------------------
-- 3. 4-ROUND ROADMAP, GOALS, TASKS & STUDY SESSIONS (PLANNER)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  target_program_ids UUID[] NOT NULL DEFAULT '{}',
  custom_target_label TEXT,
  target_date DATE,
  daily_minutes INT NOT NULL DEFAULT 45 CHECK (daily_minutes BETWEEN 15 AND 480),
  focus_round INT NOT NULL DEFAULT 1 CHECK (focus_round BETWEEN 1 AND 4),
  preferred_tracks TEXT[] NOT NULL DEFAULT '{}',
  roadmap_milestones JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  round_number INT NOT NULL DEFAULT 1 CHECK (round_number BETWEEN 1 AND 4),
  skill_tag TEXT NOT NULL DEFAULT 'general',
  status TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'in_progress', 'done')),
  due_date DATE,
  estimated_minutes INT NOT NULL DEFAULT 30 CHECK (estimated_minutes BETWEEN 5 AND 360),
  linked_route TEXT,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tasks_owner_due ON public.tasks(owner_id, status, due_date);

CREATE TABLE IF NOT EXISTS public.study_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  round_number INT NOT NULL DEFAULT 1 CHECK (round_number BETWEEN 1 AND 4),
  activity_type TEXT NOT NULL CHECK (activity_type IN ('reading', 'aptitude', 'case_lab', 'interview', 'flashcards', 'focus_timer')),
  duration_seconds INT NOT NULL CHECK (duration_seconds >= 0 AND duration_seconds <= 43200),
  reference_id UUID,
  note TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_study_sessions_owner_started ON public.study_sessions(owner_id, started_at DESC);

-- -----------------------------------------------------------------------------
-- 4. GROUPS & SCOPED RESOURCE SHARING (INVITE-ONLY COHORT)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.group_members (
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (group_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_group_members_user ON public.group_members(user_id);

CREATE TABLE IF NOT EXISTS public.group_invites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  code_hint TEXT NOT NULL,
  single_use BOOLEAN NOT NULL DEFAULT TRUE,
  max_uses INT NOT NULL DEFAULT 5 CHECK (max_uses >= 1),
  used_count INT NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.shared_resources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  shared_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  resource_type TEXT NOT NULL CHECK (resource_type IN ('document', 'note', 'flashcard_deck', 'case_template')),
  resource_id UUID NOT NULL,
  permission TEXT NOT NULL DEFAULT 'read' CHECK (permission IN ('read')),
  expires_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (group_id, resource_type, resource_id)
);

CREATE INDEX IF NOT EXISTS idx_shared_resources_lookup ON public.shared_resources(resource_type, resource_id);

CREATE OR REPLACE FUNCTION public.is_group_member(p_group_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.group_members gm
    WHERE gm.group_id = p_group_id
      AND gm.user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_group_admin(p_group_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.group_members gm
    WHERE gm.group_id = p_group_id
      AND gm.user_id = auth.uid()
      AND gm.role IN ('owner', 'admin')
  );
$$;

CREATE OR REPLACE FUNCTION public.has_active_group_share(p_resource_type TEXT, p_resource_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.shared_resources sr
    JOIN public.group_members gm ON gm.group_id = sr.group_id
    WHERE sr.resource_type = p_resource_type
      AND sr.resource_id = p_resource_id
      AND gm.user_id = auth.uid()
      AND sr.revoked_at IS NULL
      AND (sr.expires_at IS NULL OR sr.expires_at > now())
  );
$$;

REVOKE ALL ON FUNCTION public.is_group_member(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_group_member(UUID) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.is_group_admin(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_group_admin(UUID) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.has_active_group_share(TEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_active_group_share(TEXT, UUID) TO authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 5. LIBRARY DOCUMENTS, READING PROGRESS, HIGHLIGHTS, NOTES & IMPORT ADMIN
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  slug TEXT UNIQUE,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL,
  round_number INT NOT NULL DEFAULT 1 CHECK (round_number BETWEEN 1 AND 4),
  company_tag TEXT,
  difficulty TEXT NOT NULL DEFAULT 'core' CHECK (difficulty IN ('foundation', 'core', 'advanced')),
  tags TEXT[] NOT NULL DEFAULT '{}',
  mime_type TEXT NOT NULL DEFAULT 'text/markdown',
  page_count INT,
  is_scanned_notice BOOLEAN NOT NULL DEFAULT FALSE,
  rights_status TEXT NOT NULL DEFAULT 'authored_original' CHECK (
    rights_status IN ('authored_original', 'public_distributable', 'owner_approved_group', 'link_only_drive_acl', 'private_user_upload', 'restricted_pending')
  ),
  visibility TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'approved_member_catalog', 'group_shared', 'restricted_admin')),
  storage_key TEXT,
  external_drive_url TEXT,
  sections JSONB NOT NULL DEFAULT '[]'::jsonb,
  version INT NOT NULL DEFAULT 1,
  search_norm TEXT GENERATED ALWAYS AS (
    public.vn_normalize(title || ' ' || summary || ' ' || category || ' ' || COALESCE(company_tag, ''))
  ) STORED,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_documents_visibility_round ON public.documents(visibility, round_number);
CREATE INDEX IF NOT EXISTS idx_documents_owner ON public.documents(owner_id);

CREATE TABLE IF NOT EXISTS public.reading_progress (
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  document_id UUID NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  current_page INT NOT NULL DEFAULT 1 CHECK (current_page >= 1),
  total_pages INT NOT NULL DEFAULT 1 CHECK (total_pages >= 1),
  percent_complete NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (percent_complete BETWEEN 0 AND 100),
  bookmarked BOOLEAN NOT NULL DEFAULT FALSE,
  last_section_title TEXT,
  last_read_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (owner_id, document_id)
);

CREATE TABLE IF NOT EXISTS public.highlights (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  document_id UUID NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  page_locator INT NOT NULL DEFAULT 1 CHECK (page_locator >= 1),
  original_page_label TEXT,
  quote_text TEXT NOT NULL,
  annotation_note TEXT NOT NULL DEFAULT '',
  color_token TEXT NOT NULL DEFAULT 'sage' CHECK (color_token IN ('sage', 'amber', 'slate')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_highlights_owner_doc ON public.highlights(owner_id, document_id);

CREATE TABLE IF NOT EXISTS public.notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  document_id UUID REFERENCES public.documents(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  content_md TEXT NOT NULL DEFAULT '',
  tags TEXT[] NOT NULL DEFAULT '{}',
  round_number INT CHECK (round_number BETWEEN 1 AND 4),
  version INT NOT NULL DEFAULT 1 CHECK (version >= 1),
  search_norm TEXT GENERATED ALWAYS AS (
    public.vn_normalize(title || ' ' || content_md)
  ) STORED,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notes_owner_updated ON public.notes(owner_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.import_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  initiated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  mode TEXT NOT NULL CHECK (mode IN ('dry_run', 'approve', 'reconcile')),
  discovered_count INT NOT NULL DEFAULT 0,
  excluded_private_count INT NOT NULL DEFAULT 0,
  restricted_count INT NOT NULL DEFAULT 0,
  pending_review_count INT NOT NULL DEFAULT 0,
  imported_count INT NOT NULL DEFAULT 0,
  duplicate_count INT NOT NULL DEFAULT 0,
  inaccessible_count INT NOT NULL DEFAULT 0,
  failed_count INT NOT NULL DEFAULT 0,
  summary_report JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.import_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id UUID REFERENCES public.import_runs(id) ON DELETE SET NULL,
  source_key_hash TEXT NOT NULL UNIQUE,
  display_title TEXT NOT NULL,
  branch_category TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  byte_size BIGINT,
  rights_classification TEXT NOT NULL,
  review_status TEXT NOT NULL DEFAULT 'pending_review' CHECK (
    review_status IN ('excluded_private', 'restricted', 'pending_review', 'approved_link_only', 'approved_catalog', 'out_of_scope_shortcut', 'failed')
  ),
  approved_document_id UUID REFERENCES public.documents(id) ON DELETE SET NULL,
  notes TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 6. APTITUDE QUESTION SETS, HIDDEN GRADING KEYS & TIMED ATTEMPTS
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.question_sets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('numerical', 'verbal', 'logical', 'sjt', 'mixed_mock')),
  description TEXT NOT NULL,
  time_limit_seconds INT NOT NULL DEFAULT 900 CHECK (time_limit_seconds BETWEEN 120 AND 7200),
  question_count INT NOT NULL DEFAULT 5,
  difficulty TEXT NOT NULL DEFAULT 'core' CHECK (difficulty IN ('foundation', 'core', 'advanced')),
  provenance_label TEXT NOT NULL DEFAULT 'Câu hỏi luyện tập tự soạn (Authored Original)',
  version INT NOT NULL DEFAULT 1,
  published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_set_id UUID NOT NULL REFERENCES public.question_sets(id) ON DELETE CASCADE,
  ordinal INT NOT NULL,
  skill_tag TEXT NOT NULL,
  prompt_text TEXT NOT NULL,
  exhibit_table JSONB,
  options JSONB NOT NULL,
  provenance_note TEXT NOT NULL DEFAULT 'Câu hỏi luyện tập tự soạn từ khung kỹ năng tuyển dụng MT',
  version INT NOT NULL DEFAULT 1,
  UNIQUE (question_set_id, ordinal)
);

-- Answer keys live in private_grading schema — completely inaccessible to anon/authenticated!
CREATE TABLE IF NOT EXISTS private_grading.question_answer_keys (
  question_id UUID PRIMARY KEY REFERENCES public.questions(id) ON DELETE CASCADE,
  correct_option_id TEXT NOT NULL,
  option_weights JSONB,
  explanation_text TEXT NOT NULL,
  is_illustrative_sjt BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS public.quiz_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  question_set_id UUID NOT NULL REFERENCES public.question_sets(id) ON DELETE CASCADE,
  mode TEXT NOT NULL CHECK (mode IN ('practice', 'timed')),
  status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'submitted')),
  quiz_version INT NOT NULL DEFAULT 1,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deadline_at TIMESTAMPTZ,
  submitted_at TIMESTAMPTZ,
  draft_answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  flagged_questions TEXT[] NOT NULL DEFAULT '{}',
  score_correct INT,
  score_total INT,
  accuracy_pct NUMERIC(5,2),
  duration_seconds INT,
  graded_snapshot JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_quiz_attempts_owner ON public.quiz_attempts(owner_id, created_at DESC);

-- Idempotent server-side grading RPC (reads private_grading safely ONLY upon submit)
CREATE OR REPLACE FUNCTION public.submit_quiz_attempt(
  p_attempt_id UUID,
  p_answers JSONB DEFAULT NULL
)
RETURNS public.quiz_attempts
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_grading
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_attempt public.quiz_attempts%ROWTYPE;
  v_final_answers JSONB;
  v_total INT := 0;
  v_correct INT := 0;
  v_selected TEXT;
  v_is_correct BOOLEAN;
  v_items JSONB := '[]'::jsonb;
  v_skill_stats JSONB := '{}'::jsonb;
  v_duration INT;
  rec RECORD;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'AUTHENTICATION_REQUIRED';
  END IF;

  SELECT * INTO v_attempt
  FROM public.quiz_attempts
  WHERE id = p_attempt_id
    AND owner_id = v_uid
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ATTEMPT_NOT_FOUND_OR_FORBIDDEN';
  END IF;

  -- Idempotency: if already submitted, return immutable snapshot untouched
  IF v_attempt.status = 'submitted' THEN
    RETURN v_attempt;
  END IF;

  v_final_answers := COALESCE(p_answers, v_attempt.draft_answers, '{}'::jsonb);

  FOR rec IN
    SELECT q.id, q.ordinal, q.skill_tag, q.prompt_text,
           k.correct_option_id, k.explanation_text, k.is_illustrative_sjt
    FROM public.questions q
    JOIN private_grading.question_answer_keys k ON k.question_id = q.id
    WHERE q.question_set_id = v_attempt.question_set_id
    ORDER BY q.ordinal ASC
  LOOP
    v_total := v_total + 1;
    v_selected := v_final_answers ->> (rec.id::text);
    v_is_correct := (v_selected IS NOT NULL AND v_selected = rec.correct_option_id);
    IF v_is_correct THEN
      v_correct := v_correct + 1;
    END IF;

    v_items := v_items || jsonb_build_array(
      jsonb_build_object(
        'question_id', rec.id,
        'ordinal', rec.ordinal,
        'skill_tag', rec.skill_tag,
        'selected_option_id', v_selected,
        'correct_option_id', rec.correct_option_id,
        'is_correct', v_is_correct,
        'explanation_text', rec.explanation_text,
        'is_illustrative_sjt', rec.is_illustrative_sjt
      )
    );
  END LOOP;

  v_duration := GREATEST(1, LEAST(
    EXTRACT(EPOCH FROM (now() - v_attempt.started_at))::INT,
    COALESCE(EXTRACT(EPOCH FROM (v_attempt.deadline_at - v_attempt.started_at))::INT + 30, 7200)
  ));

  UPDATE public.quiz_attempts
  SET status = 'submitted',
      draft_answers = v_final_answers,
      submitted_at = now(),
      score_correct = v_correct,
      score_total = v_total,
      accuracy_pct = CASE WHEN v_total > 0 THEN ROUND((v_correct::numeric / v_total::numeric) * 100, 2) ELSE 0 END,
      duration_seconds = v_duration,
      graded_snapshot = jsonb_build_object(
        'items', v_items,
        'late_past_deadline', (v_attempt.mode = 'timed' AND v_attempt.deadline_at IS NOT NULL AND now() > (v_attempt.deadline_at + interval '15 seconds'))
      ),
      updated_at = now()
  WHERE id = v_attempt.id
  RETURNING * INTO v_attempt;

  INSERT INTO public.study_sessions (owner_id, round_number, activity_type, duration_seconds, reference_id, started_at, ended_at)
  VALUES (v_uid, 2, 'aptitude', v_duration, v_attempt.id, v_attempt.started_at, now());

  RETURN v_attempt;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_quiz_attempt(UUID, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_quiz_attempt(UUID, JSONB) TO authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 7. CASE LAB (8 CATEGORIES, EXHIBITS, HIDDEN SAMPLE OUTLINE & RUBRIC DRAFTS)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (
    category IN ('marketing', 'business', 'hr_ceo', 'product', 'business_analyst', 'mt_mock', 'case_research', 'startup_idea', 'supply_chain')
  ),
  industry TEXT NOT NULL,
  format TEXT NOT NULL DEFAULT 'interviewer_led' CHECK (format IN ('candidate_led', 'interviewer_led', 'written_case', 'group_ac')),
  difficulty TEXT NOT NULL DEFAULT 'core' CHECK (difficulty IN ('foundation', 'core', 'advanced')),
  estimated_minutes INT NOT NULL DEFAULT 35,
  provenance_label TEXT NOT NULL DEFAULT 'Tình huống giả định tự soạn (Original Practice Case)',
  brief_md TEXT NOT NULL,
  exhibits JSONB NOT NULL DEFAULT '[]'::jsonb,
  rubric_criteria JSONB NOT NULL DEFAULT '[]'::jsonb,
  published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS private_grading.case_reference_guides (
  case_id UUID PRIMARY KEY REFERENCES public.cases(id) ON DELETE CASCADE,
  sample_structure_md TEXT NOT NULL,
  key_calculations_md TEXT NOT NULL,
  sample_recommendation_md TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.case_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  case_id UUID NOT NULL REFERENCES public.cases(id) ON DELETE CASCADE,
  mode TEXT NOT NULL DEFAULT 'practice' CHECK (mode IN ('practice', 'timed')),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted')),
  step_structure_md TEXT NOT NULL DEFAULT '',
  step_sizing_md TEXT NOT NULL DEFAULT '',
  step_analysis_md TEXT NOT NULL DEFAULT '',
  step_recommendation_md TEXT NOT NULL DEFAULT '',
  self_scores JSONB NOT NULL DEFAULT '{}'::jsonb,
  reflection_note TEXT NOT NULL DEFAULT '',
  revealed_guide JSONB,
  version INT NOT NULL DEFAULT 1,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  submitted_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_case_attempts_owner ON public.case_attempts(owner_id, updated_at DESC);

CREATE OR REPLACE FUNCTION public.submit_case_attempt(
  p_attempt_id UUID,
  p_self_scores JSONB DEFAULT '{}'::jsonb,
  p_reflection TEXT DEFAULT ''
)
RETURNS public.case_attempts
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_grading
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_attempt public.case_attempts%ROWTYPE;
  v_guide private_grading.case_reference_guides%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'AUTHENTICATION_REQUIRED';
  END IF;

  SELECT * INTO v_attempt
  FROM public.case_attempts
  WHERE id = p_attempt_id AND owner_id = v_uid
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'CASE_ATTEMPT_NOT_FOUND';
  END IF;

  SELECT * INTO v_guide
  FROM private_grading.case_reference_guides
  WHERE case_id = v_attempt.case_id;

  UPDATE public.case_attempts
  SET status = 'submitted',
      self_scores = COALESCE(p_self_scores, v_attempt.self_scores),
      reflection_note = COALESCE(p_reflection, v_attempt.reflection_note),
      submitted_at = COALESCE(v_attempt.submitted_at, now()),
      revealed_guide = CASE
        WHEN v_guide.case_id IS NOT NULL THEN jsonb_build_object(
          'sample_structure_md', v_guide.sample_structure_md,
          'key_calculations_md', v_guide.key_calculations_md,
          'sample_recommendation_md', v_guide.sample_recommendation_md
        )
        ELSE NULL
      END,
      version = v_attempt.version + 1,
      updated_at = now()
  WHERE id = v_attempt.id
  RETURNING * INTO v_attempt;

  RETURN v_attempt;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_case_attempt(UUID, JSONB, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_case_attempt(UUID, JSONB, TEXT) TO authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 8. INTERVIEW: STAR STORIES, COMPETENCY QUESTIONS & PRIVATE CV CHECKLIST
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.interview_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  competency TEXT NOT NULL,
  round_type TEXT NOT NULL DEFAULT 'behavioral' CHECK (round_type IN ('behavioral', 'digital_hirevue', 'functional', 'assessment_centre')),
  prompt_vi TEXT NOT NULL,
  prompt_en TEXT NOT NULL,
  rubric_points JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.star_stories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  competency_tags TEXT[] NOT NULL DEFAULT '{}',
  situation_md TEXT NOT NULL DEFAULT '',
  task_md TEXT NOT NULL DEFAULT '',
  action_md TEXT NOT NULL DEFAULT '',
  result_md TEXT NOT NULL DEFAULT '',
  metrics_evidence TEXT NOT NULL DEFAULT '',
  follow_up_qa TEXT NOT NULL DEFAULT '',
  self_rating INT CHECK (self_rating BETWEEN 1 AND 5),
  version INT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_star_stories_owner ON public.star_stories(owner_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.cv_profiles (
  owner_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  target_function TEXT NOT NULL DEFAULT 'General Management / Commercial',
  checklist_state JSONB NOT NULL DEFAULT '{}'::jsonb,
  private_cv_filename TEXT,
  private_cv_storage_key TEXT,
  private_cv_mime TEXT,
  private_cv_bytes INT,
  private_cv_sha256 TEXT,
  private_notes TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 9. SRS FLASHCARDS & GATED AI CONVERSATIONS
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.flashcards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  deck_name TEXT NOT NULL DEFAULT 'Trọng tâm MT',
  front_text TEXT NOT NULL,
  back_text TEXT NOT NULL,
  round_number INT NOT NULL DEFAULT 2 CHECK (round_number BETWEEN 1 AND 4),
  ease_factor NUMERIC(4,2) NOT NULL DEFAULT 2.50 CHECK (ease_factor >= 1.30),
  interval_days INT NOT NULL DEFAULT 0 CHECK (interval_days >= 0),
  repetitions INT NOT NULL DEFAULT 0 CHECK (repetitions >= 0),
  due_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_flashcards_owner_due ON public.flashcards(owner_id, due_at ASC);

CREATE TABLE IF NOT EXISTS public.ai_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT 'Phiên hỏi đáp học liệu',
  messages JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 10. GRANT TABLE PERMISSIONS TO AUTHENTICATED / ANON (GATED BY RLS BELOW!)
-- -----------------------------------------------------------------------------
GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.profiles,
  public.user_applications,
  public.user_goals,
  public.tasks,
  public.study_sessions,
  public.groups,
  public.group_members,
  public.group_invites,
  public.shared_resources,
  public.documents,
  public.reading_progress,
  public.highlights,
  public.notes,
  public.quiz_attempts,
  public.case_attempts,
  public.star_stories,
  public.cv_profiles,
  public.flashcards,
  public.ai_conversations,
  public.import_runs,
  public.import_items,
  public.invitations
TO authenticated;

GRANT SELECT ON
  public.app_memberships,
  public.companies,
  public.programs,
  public.question_sets,
  public.questions,
  public.cases,
  public.interview_questions
TO authenticated;

-- Service role full access for migrations/seeds/auth provisioning
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA private_grading TO service_role;

-- -----------------------------------------------------------------------------
-- 11. MANDATORY ROW-LEVEL SECURITY (RLS) ON EVERY EXPOSED TABLE (DENY DEFAULT)
-- -----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.programs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shared_resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reading_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.highlights ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.import_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.import_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_sets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.case_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interview_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.star_stories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cv_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flashcards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_conversations ENABLE ROW LEVEL SECURITY;

-- Force RLS even for table owners unless BYPASSRLS (service_role)
ALTER TABLE public.profiles FORCE ROW LEVEL SECURITY;
ALTER TABLE public.app_memberships FORCE ROW LEVEL SECURITY;
ALTER TABLE public.invitations FORCE ROW LEVEL SECURITY;
ALTER TABLE public.companies FORCE ROW LEVEL SECURITY;
ALTER TABLE public.programs FORCE ROW LEVEL SECURITY;
ALTER TABLE public.user_applications FORCE ROW LEVEL SECURITY;
ALTER TABLE public.user_goals FORCE ROW LEVEL SECURITY;
ALTER TABLE public.tasks FORCE ROW LEVEL SECURITY;
ALTER TABLE public.study_sessions FORCE ROW LEVEL SECURITY;
ALTER TABLE public.groups FORCE ROW LEVEL SECURITY;
ALTER TABLE public.group_members FORCE ROW LEVEL SECURITY;
ALTER TABLE public.group_invites FORCE ROW LEVEL SECURITY;
ALTER TABLE public.shared_resources FORCE ROW LEVEL SECURITY;
ALTER TABLE public.documents FORCE ROW LEVEL SECURITY;
ALTER TABLE public.reading_progress FORCE ROW LEVEL SECURITY;
ALTER TABLE public.highlights FORCE ROW LEVEL SECURITY;
ALTER TABLE public.notes FORCE ROW LEVEL SECURITY;
ALTER TABLE public.import_runs FORCE ROW LEVEL SECURITY;
ALTER TABLE public.import_items FORCE ROW LEVEL SECURITY;
ALTER TABLE public.question_sets FORCE ROW LEVEL SECURITY;
ALTER TABLE public.questions FORCE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_attempts FORCE ROW LEVEL SECURITY;
ALTER TABLE public.cases FORCE ROW LEVEL SECURITY;
ALTER TABLE public.case_attempts FORCE ROW LEVEL SECURITY;
ALTER TABLE public.interview_questions FORCE ROW LEVEL SECURITY;
ALTER TABLE public.star_stories FORCE ROW LEVEL SECURITY;
ALTER TABLE public.cv_profiles FORCE ROW LEVEL SECURITY;
ALTER TABLE public.flashcards FORCE ROW LEVEL SECURITY;
ALTER TABLE public.ai_conversations FORCE ROW LEVEL SECURITY;

-- 11.1 Profiles & Memberships (No public user directory; user sees own profile or co-member minimal row)
DROP POLICY IF EXISTS profiles_select_own ON public.profiles;
CREATE POLICY profiles_select_own ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid());

DROP POLICY IF EXISTS profiles_insert_own ON public.profiles;
CREATE POLICY profiles_insert_own ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS profiles_update_own ON public.profiles;
CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS profiles_delete_own ON public.profiles;
CREATE POLICY profiles_delete_own ON public.profiles
  FOR DELETE TO authenticated
  USING (id = auth.uid());

-- Users can ONLY read their own membership (cannot insert/elevate own role!)
DROP POLICY IF EXISTS memberships_select_own ON public.app_memberships;
CREATE POLICY memberships_select_own ON public.app_memberships
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_app_admin());

-- Invitations & Imports: STRICTLY admin only
DROP POLICY IF EXISTS invitations_admin_all ON public.invitations;
CREATE POLICY invitations_admin_all ON public.invitations
  FOR ALL TO authenticated
  USING (public.is_app_admin())
  WITH CHECK (public.is_app_admin());

DROP POLICY IF EXISTS import_runs_admin_all ON public.import_runs;
CREATE POLICY import_runs_admin_all ON public.import_runs
  FOR ALL TO authenticated
  USING (public.is_app_admin())
  WITH CHECK (public.is_app_admin());

DROP POLICY IF EXISTS import_items_admin_all ON public.import_items;
CREATE POLICY import_items_admin_all ON public.import_items
  FOR ALL TO authenticated
  USING (public.is_app_admin())
  WITH CHECK (public.is_app_admin());

-- 11.2 Catalog tables: ONLY active approved app members can read
DROP POLICY IF EXISTS companies_member_read ON public.companies;
CREATE POLICY companies_member_read ON public.companies
  FOR SELECT TO authenticated
  USING (public.is_active_member());

DROP POLICY IF EXISTS programs_member_read ON public.programs;
CREATE POLICY programs_member_read ON public.programs
  FOR SELECT TO authenticated
  USING (public.is_active_member());

DROP POLICY IF EXISTS question_sets_member_read ON public.question_sets;
CREATE POLICY question_sets_member_read ON public.question_sets
  FOR SELECT TO authenticated
  USING (public.is_active_member() AND published = TRUE);

DROP POLICY IF EXISTS questions_member_read ON public.questions;
CREATE POLICY questions_member_read ON public.questions
  FOR SELECT TO authenticated
  USING (public.is_active_member());

DROP POLICY IF EXISTS cases_member_read ON public.cases;
CREATE POLICY cases_member_read ON public.cases
  FOR SELECT TO authenticated
  USING (public.is_active_member() AND published = TRUE);

DROP POLICY IF EXISTS interview_questions_member_read ON public.interview_questions;
CREATE POLICY interview_questions_member_read ON public.interview_questions
  FOR SELECT TO authenticated
  USING (public.is_active_member());

-- 11.3 Strictly Private User-Owned Tables (owner_id = auth.uid() AND active member)
DROP POLICY IF EXISTS user_applications_owner_all ON public.user_applications;
CREATE POLICY user_applications_owner_all ON public.user_applications
  FOR ALL TO authenticated
  USING (owner_id = auth.uid() AND public.is_active_member())
  WITH CHECK (owner_id = auth.uid() AND public.is_active_member());

DROP POLICY IF EXISTS user_goals_owner_all ON public.user_goals;
CREATE POLICY user_goals_owner_all ON public.user_goals
  FOR ALL TO authenticated
  USING (owner_id = auth.uid() AND public.is_active_member())
  WITH CHECK (owner_id = auth.uid() AND public.is_active_member());

DROP POLICY IF EXISTS tasks_owner_all ON public.tasks;
CREATE POLICY tasks_owner_all ON public.tasks
  FOR ALL TO authenticated
  USING (owner_id = auth.uid() AND public.is_active_member())
  WITH CHECK (owner_id = auth.uid() AND public.is_active_member());

DROP POLICY IF EXISTS study_sessions_owner_all ON public.study_sessions;
CREATE POLICY study_sessions_owner_all ON public.study_sessions
  FOR ALL TO authenticated
  USING (owner_id = auth.uid() AND public.is_active_member())
  WITH CHECK (owner_id = auth.uid() AND public.is_active_member());

DROP POLICY IF EXISTS reading_progress_owner_all ON public.reading_progress;
CREATE POLICY reading_progress_owner_all ON public.reading_progress
  FOR ALL TO authenticated
  USING (owner_id = auth.uid() AND public.is_active_member())
  WITH CHECK (owner_id = auth.uid() AND public.is_active_member());

DROP POLICY IF EXISTS highlights_owner_all ON public.highlights;
CREATE POLICY highlights_owner_all ON public.highlights
  FOR ALL TO authenticated
  USING (owner_id = auth.uid() AND public.is_active_member())
  WITH CHECK (owner_id = auth.uid() AND public.is_active_member());

DROP POLICY IF EXISTS quiz_attempts_owner_all ON public.quiz_attempts;
CREATE POLICY quiz_attempts_owner_all ON public.quiz_attempts
  FOR ALL TO authenticated
  USING (owner_id = auth.uid() AND public.is_active_member())
  WITH CHECK (owner_id = auth.uid() AND public.is_active_member());

DROP POLICY IF EXISTS case_attempts_owner_all ON public.case_attempts;
CREATE POLICY case_attempts_owner_all ON public.case_attempts
  FOR ALL TO authenticated
  USING (owner_id = auth.uid() AND public.is_active_member())
  WITH CHECK (owner_id = auth.uid() AND public.is_active_member());

DROP POLICY IF EXISTS star_stories_owner_all ON public.star_stories;
CREATE POLICY star_stories_owner_all ON public.star_stories
  FOR ALL TO authenticated
  USING (owner_id = auth.uid() AND public.is_active_member())
  WITH CHECK (owner_id = auth.uid() AND public.is_active_member());

DROP POLICY IF EXISTS cv_profiles_owner_all ON public.cv_profiles;
CREATE POLICY cv_profiles_owner_all ON public.cv_profiles
  FOR ALL TO authenticated
  USING (owner_id = auth.uid() AND public.is_active_member())
  WITH CHECK (owner_id = auth.uid() AND public.is_active_member());

DROP POLICY IF EXISTS flashcards_owner_all ON public.flashcards;
CREATE POLICY flashcards_owner_all ON public.flashcards
  FOR ALL TO authenticated
  USING (owner_id = auth.uid() AND public.is_active_member())
  WITH CHECK (owner_id = auth.uid() AND public.is_active_member());

DROP POLICY IF EXISTS ai_conversations_owner_all ON public.ai_conversations;
CREATE POLICY ai_conversations_owner_all ON public.ai_conversations
  FOR ALL TO authenticated
  USING (owner_id = auth.uid() AND public.is_active_member())
  WITH CHECK (owner_id = auth.uid() AND public.is_active_member());

-- 11.4 Documents & Notes (Owner OR Approved Catalog OR Active Non-Revoked Group Share)
DROP POLICY IF EXISTS documents_select_scoped ON public.documents;
CREATE POLICY documents_select_scoped ON public.documents
  FOR SELECT TO authenticated
  USING (
    public.is_active_member() AND (
      owner_id = auth.uid()
      OR visibility = 'approved_member_catalog'
      OR (visibility = 'restricted_admin' AND public.is_app_admin())
      OR public.has_active_group_share('document', id)
    )
  );

DROP POLICY IF EXISTS documents_insert_owner ON public.documents;
CREATE POLICY documents_insert_owner ON public.documents
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_active_member() AND (
      (owner_id = auth.uid() AND visibility IN ('private', 'group_shared'))
      OR public.is_app_admin()
    )
  );

DROP POLICY IF EXISTS documents_update_owner ON public.documents;
CREATE POLICY documents_update_owner ON public.documents
  FOR UPDATE TO authenticated
  USING (
    public.is_active_member() AND (owner_id = auth.uid() OR public.is_app_admin())
  )
  WITH CHECK (
    public.is_active_member() AND (
      (owner_id = auth.uid() AND visibility IN ('private', 'group_shared'))
      OR public.is_app_admin()
    )
  );

DROP POLICY IF EXISTS documents_delete_owner ON public.documents;
CREATE POLICY documents_delete_owner ON public.documents
  FOR DELETE TO authenticated
  USING (
    public.is_active_member() AND (owner_id = auth.uid() OR public.is_app_admin())
  );

DROP POLICY IF EXISTS notes_select_scoped ON public.notes;
CREATE POLICY notes_select_scoped ON public.notes
  FOR SELECT TO authenticated
  USING (
    public.is_active_member() AND (
      owner_id = auth.uid()
      OR public.has_active_group_share('note', id)
    )
  );

DROP POLICY IF EXISTS notes_insert_owner ON public.notes;
CREATE POLICY notes_insert_owner ON public.notes
  FOR INSERT TO authenticated
  WITH CHECK (owner_id = auth.uid() AND public.is_active_member());

DROP POLICY IF EXISTS notes_update_owner ON public.notes;
CREATE POLICY notes_update_owner ON public.notes
  FOR UPDATE TO authenticated
  USING (owner_id = auth.uid() AND public.is_active_member())
  WITH CHECK (owner_id = auth.uid() AND public.is_active_member());

DROP POLICY IF EXISTS notes_delete_owner ON public.notes;
CREATE POLICY notes_delete_owner ON public.notes
  FOR DELETE TO authenticated
  USING (owner_id = auth.uid() AND public.is_active_member());

-- 11.5 Groups, Group Members, Group Invites & Shared Resources
DROP POLICY IF EXISTS groups_select_member ON public.groups;
CREATE POLICY groups_select_member ON public.groups
  FOR SELECT TO authenticated
  USING (
    public.is_active_member() AND (owner_id = auth.uid() OR public.is_group_member(id))
  );

DROP POLICY IF EXISTS groups_insert_owner ON public.groups;
CREATE POLICY groups_insert_owner ON public.groups
  FOR INSERT TO authenticated
  WITH CHECK (owner_id = auth.uid() AND public.is_active_member());

DROP POLICY IF EXISTS groups_update_owner ON public.groups;
CREATE POLICY groups_update_owner ON public.groups
  FOR UPDATE TO authenticated
  USING (owner_id = auth.uid() AND public.is_active_member())
  WITH CHECK (owner_id = auth.uid() AND public.is_active_member());

DROP POLICY IF EXISTS groups_delete_owner ON public.groups;
CREATE POLICY groups_delete_owner ON public.groups
  FOR DELETE TO authenticated
  USING (owner_id = auth.uid() AND public.is_active_member());

DROP POLICY IF EXISTS group_members_select_scoped ON public.group_members;
CREATE POLICY group_members_select_scoped ON public.group_members
  FOR SELECT TO authenticated
  USING (public.is_active_member() AND (user_id = auth.uid() OR public.is_group_member(group_id)));

DROP POLICY IF EXISTS group_members_manage_admin ON public.group_members;
CREATE POLICY group_members_manage_admin ON public.group_members
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_active_member() AND (
      public.is_group_admin(group_id)
      OR EXISTS (SELECT 1 FROM public.groups g WHERE g.id = group_id AND g.owner_id = auth.uid())
    )
  );

DROP POLICY IF EXISTS group_members_delete_scoped ON public.group_members;
CREATE POLICY group_members_delete_scoped ON public.group_members
  FOR DELETE TO authenticated
  USING (
    public.is_active_member() AND (user_id = auth.uid() OR public.is_group_admin(group_id))
  );

DROP POLICY IF EXISTS group_invites_admin_all ON public.group_invites;
CREATE POLICY group_invites_admin_all ON public.group_invites
  FOR ALL TO authenticated
  USING (public.is_active_member() AND public.is_group_admin(group_id))
  WITH CHECK (public.is_active_member() AND public.is_group_admin(group_id) AND created_by = auth.uid());

DROP POLICY IF EXISTS shared_resources_select_member ON public.shared_resources;
CREATE POLICY shared_resources_select_member ON public.shared_resources
  FOR SELECT TO authenticated
  USING (public.is_active_member() AND public.is_group_member(group_id));

DROP POLICY IF EXISTS shared_resources_insert_owner ON public.shared_resources;
CREATE POLICY shared_resources_insert_owner ON public.shared_resources
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_active_member()
    AND shared_by = auth.uid()
    AND public.is_group_member(group_id)
    AND (
      (resource_type = 'note' AND EXISTS (SELECT 1 FROM public.notes n WHERE n.id = resource_id AND n.owner_id = auth.uid()))
      OR (resource_type = 'document' AND EXISTS (SELECT 1 FROM public.documents d WHERE d.id = resource_id AND (d.owner_id = auth.uid() OR d.visibility = 'approved_member_catalog')))
    )
  );

DROP POLICY IF EXISTS shared_resources_update_revoker ON public.shared_resources;
CREATE POLICY shared_resources_update_revoker ON public.shared_resources
  FOR UPDATE TO authenticated
  USING (
    public.is_active_member() AND (shared_by = auth.uid() OR public.is_group_admin(group_id))
  )
  WITH CHECK (
    public.is_active_member() AND (shared_by = auth.uid() OR public.is_group_admin(group_id))
  );

DROP POLICY IF EXISTS shared_resources_delete_revoker ON public.shared_resources;
CREATE POLICY shared_resources_delete_revoker ON public.shared_resources
  FOR DELETE TO authenticated
  USING (
    public.is_active_member() AND (shared_by = auth.uid() OR public.is_group_admin(group_id))
  );

-- Redeem group invite RPC (enforces expiry, revocation, single-use/max-uses atomically)
CREATE OR REPLACE FUNCTION public.redeem_group_invite(raw_token TEXT)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_hash TEXT;
  v_inv public.group_invites%ROWTYPE;
BEGIN
  IF v_uid IS NULL OR NOT public.is_active_member() THEN
    RAISE EXCEPTION 'ACTIVE_MEMBERSHIP_REQUIRED';
  END IF;

  v_hash := encode(sha256(convert_to(trim(raw_token), 'UTF8')), 'hex');

  SELECT * INTO v_inv
  FROM public.group_invites
  WHERE token_hash = v_hash
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'GROUP_INVITE_INVALID';
  END IF;
  IF v_inv.revoked_at IS NOT NULL THEN
    RAISE EXCEPTION 'GROUP_INVITE_REVOKED';
  END IF;
  IF v_inv.expires_at <= now() THEN
    RAISE EXCEPTION 'GROUP_INVITE_EXPIRED';
  END IF;
  IF v_inv.used_count >= v_inv.max_uses THEN
    RAISE EXCEPTION 'GROUP_INVITE_EXHAUSTED';
  END IF;

  UPDATE public.group_invites
  SET used_count = used_count + 1
  WHERE id = v_inv.id;

  INSERT INTO public.group_members (group_id, user_id, role)
  VALUES (v_inv.group_id, v_uid, 'member')
  ON CONFLICT (group_id, user_id) DO NOTHING;

  RETURN v_inv.group_id;
END;
$$;

REVOKE ALL ON FUNCTION public.redeem_group_invite(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.redeem_group_invite(TEXT) TO authenticated, service_role;
