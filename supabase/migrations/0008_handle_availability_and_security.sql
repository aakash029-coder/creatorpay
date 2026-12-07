-- CreatorPay Migration 0008: Secure Creator Handle Availability RPC
--
-- Goals:
--   1. Fix false-positive username availability checks on private/unpublished profiles
--      and permanently retired handles without weakening creator_profiles or creator_handles RLS.
--   2. Expose a single boolean SECURITY DEFINER helper restricted to server-side service_role
--      that checks both public.creator_handles and public.creator_profiles case-insensitively.

CREATE OR REPLACE FUNCTION public.is_creator_handle_available(
  p_handle text,
  p_exclude_user_id uuid DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_normalized text;
BEGIN
  v_normalized := pg_catalog.lower(pg_catalog.btrim(COALESCE(p_handle, '')));

  IF v_normalized !~ '^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$' THEN
    RETURN false;
  END IF;

  IF public.is_reserved_creator_handle(v_normalized) THEN
    RETURN false;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.creator_handles ch
    WHERE pg_catalog.lower(ch.handle) = v_normalized
      AND (p_exclude_user_id IS NULL OR ch.user_id IS DISTINCT FROM p_exclude_user_id)
  ) THEN
    RETURN false;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.creator_profiles cp
    WHERE pg_catalog.lower(cp.username) = v_normalized
      AND (p_exclude_user_id IS NULL OR cp.user_id IS DISTINCT FROM p_exclude_user_id)
  ) THEN
    RETURN false;
  END IF;

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.is_creator_handle_available(text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_creator_handle_available(text, uuid) TO service_role;
