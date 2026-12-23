-- =============================================================================
-- FOLIO MT — ADVISOR HARDENING & FOREIGN KEY COVERING INDEXES (0006)
-- =============================================================================

REVOKE EXECUTE ON FUNCTION public.is_app_admin() FROM anon;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'postgres')
     AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'folio_runtime') THEN
    EXECUTE 'GRANT folio_runtime TO postgres';
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS idx_ai_conversations_owner ON public.ai_conversations(owner_id);
CREATE INDEX IF NOT EXISTS idx_case_attempts_case ON public.case_attempts(case_id);
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_question_set ON public.quiz_attempts(question_set_id);
CREATE INDEX IF NOT EXISTS idx_reading_progress_document ON public.reading_progress(document_id);
CREATE INDEX IF NOT EXISTS idx_highlights_document ON public.highlights(document_id);
CREATE INDEX IF NOT EXISTS idx_notes_document ON public.notes(document_id);
CREATE INDEX IF NOT EXISTS idx_user_applications_program ON public.user_applications(program_id);
CREATE INDEX IF NOT EXISTS idx_groups_owner ON public.groups(owner_id);
CREATE INDEX IF NOT EXISTS idx_group_invites_group ON public.group_invites(group_id);
CREATE INDEX IF NOT EXISTS idx_import_items_run ON public.import_items(run_id);
