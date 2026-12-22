DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'folio_runtime') THEN
    CREATE ROLE folio_runtime NOLOGIN;
  END IF;
END
$$;

GRANT authenticated TO folio_runtime;

CREATE SCHEMA IF NOT EXISTS folio_internal;
REVOKE ALL ON SCHEMA folio_internal FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA folio_internal TO folio_runtime;

CREATE OR REPLACE FUNCTION folio_internal.provision_verified_user(
  p_user_id uuid, p_email text, p_display_name text, p_bootstrap_admin boolean
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM auth.users
    WHERE id = p_user_id AND lower(email) = lower(p_email) AND email_confirmed_at IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'VERIFIED_AUTH_USER_REQUIRED';
  END IF;

  INSERT INTO public.profiles AS profile (id, email, display_name)
  VALUES (
    p_user_id,
    lower(p_email),
    COALESCE(NULLIF(left(p_display_name, 160), ''), split_part(p_email, '@', 1))
  )
  ON CONFLICT (id) DO UPDATE SET email = excluded.email
  WHERE profile.email IS DISTINCT FROM excluded.email;

  INSERT INTO public.app_memberships (user_id, role, status)
  VALUES (
    p_user_id,
    CASE WHEN p_bootstrap_admin THEN 'admin' ELSE 'member' END,
    CASE WHEN p_bootstrap_admin THEN 'active' ELSE 'pending' END
  )
  ON CONFLICT (user_id) DO NOTHING;
END
$$;

REVOKE ALL ON FUNCTION folio_internal.provision_verified_user(uuid, text, text, boolean)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION folio_internal.provision_verified_user(uuid, text, text, boolean)
  TO folio_runtime;
