-- Supabase Storage manages these tables. The local file adapter does not use this schema.
DO $$
BEGIN
  IF to_regclass('storage.buckets') IS NULL OR to_regclass('storage.objects') IS NULL THEN
    RETURN;
  END IF;

  INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  VALUES (
    'personal-docs', 'personal-docs', false, 5242880,
    ARRAY['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
  )
  ON CONFLICT (id) DO NOTHING;

  IF EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'personal-docs' AND public) THEN
    RAISE EXCEPTION 'FOLIO_PERSONAL_DOCS_BUCKET_MUST_BE_PRIVATE';
  END IF;

  DROP POLICY IF EXISTS folio_private_cv_boundary ON storage.objects;
  CREATE POLICY folio_private_cv_boundary ON storage.objects
    AS RESTRICTIVE
    TO PUBLIC
    USING (
      bucket_id <> 'personal-docs'
      OR (public.is_active_member() AND split_part(name, '/', 1) = auth.uid()::text)
    )
    WITH CHECK (
      bucket_id <> 'personal-docs'
      OR (public.is_active_member() AND split_part(name, '/', 1) = auth.uid()::text)
    );

  DROP POLICY IF EXISTS folio_private_cv_owner ON storage.objects;
  CREATE POLICY folio_private_cv_owner ON storage.objects
    FOR ALL TO authenticated
    USING (bucket_id = 'personal-docs')
    WITH CHECK (bucket_id = 'personal-docs');
END
$$;
