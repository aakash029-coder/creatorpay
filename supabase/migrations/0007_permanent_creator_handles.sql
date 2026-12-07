-- CreatorPay Migration 0007: Permanent Immutable Creator Handles Registry
-- Guarantees:
--   1. Every user automatically receives exactly one globally unique, case-insensitive Creator Handle at signup.
--   2. Handles are immutable (cannot be edited or transferred).
--   3. Deleted accounts never release or recycle handles (original_user_id retained permanently).
--   4. Atomic Postgres allocation protects against simultaneous signup race conditions.
--   5. Existing accounts are preserved and safely backfilled without data loss.

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.users u
    WHERE u.id = (SELECT auth.uid())
      AND u.role = 'admin'
      AND u.account_status = 'active'
  );
$$;

REVOKE ALL ON FUNCTION private.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_admin() TO authenticated, service_role;

-- System reserved handle guard matching app validation rules
CREATE OR REPLACE FUNCTION public.is_reserved_creator_handle(p_handle text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT lower(trim(COALESCE(p_handle, ''))) = ANY (ARRAY[
    'admin', 'api', 'app', 'auth', 'creator', 'creators', 'dashboard',
    'demo', 'docs', 'embed', 'faq', 'features', 'forgot-password', 'health',
    'help', 'how-it-works', 'login', 'pricing', 'privacy', 'receipt',
    'reset-password', 'settings', 'signup', 'support', 'terms', 'wallet'
  ]);
$$;

-- 1. Immutable permanent handle registry (retained even if auth.users is deleted)
CREATE TABLE IF NOT EXISTS public.creator_handles (
  handle text PRIMARY KEY,
  original_user_id uuid NOT NULL UNIQUE,
  user_id uuid UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  retired_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_creator_handle_format CHECK (handle ~ '^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$'),
  CONSTRAINT chk_creator_handle_lowercase CHECK (handle = lower(handle)),
  CONSTRAINT chk_creator_handle_not_reserved CHECK (NOT public.is_reserved_creator_handle(handle))
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_creator_handles_handle_ci
  ON public.creator_handles (lower(handle));

CREATE INDEX IF NOT EXISTS idx_creator_handles_user_id
  ON public.creator_handles (user_id)
  WHERE user_id IS NOT NULL;

ALTER TABLE public.creator_handles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "creator_handles_select_own_or_admin" ON public.creator_handles;
CREATE POLICY "creator_handles_select_own_or_admin"
  ON public.creator_handles FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id OR private.is_admin());

-- Enforce DB-level immutability and no deletion/recycling on creator_handles
CREATE OR REPLACE FUNCTION public.enforce_creator_handles_immutability()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Permanent Creator Handles cannot be deleted or recycled';
  END IF;

  IF NEW.handle IS DISTINCT FROM OLD.handle THEN
    RAISE EXCEPTION 'Permanent Creator Handle cannot be changed';
  END IF;

  IF NEW.original_user_id IS DISTINCT FROM OLD.original_user_id THEN
    RAISE EXCEPTION 'Creator Handle ownership cannot be transferred';
  END IF;

  IF OLD.user_id IS NULL AND NEW.user_id IS NOT NULL THEN
    RAISE EXCEPTION 'Retired Creator Handles cannot be reassigned';
  END IF;

  IF OLD.user_id IS NOT NULL AND NEW.user_id IS NOT NULL AND NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'Creator Handle cannot be reassigned to a different user';
  END IF;

  -- Account deleted -> FK ON DELETE SET NULL clears user_id; stamp retired_at automatically
  IF OLD.user_id IS NOT NULL AND NEW.user_id IS NULL THEN
    NEW.retired_at = COALESCE(NEW.retired_at, now());
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_creator_handles_immutable ON public.creator_handles;
CREATE TRIGGER trg_creator_handles_immutable
  BEFORE UPDATE OR DELETE ON public.creator_handles
  FOR EACH ROW EXECUTE FUNCTION public.enforce_creator_handles_immutability();

-- 2. Clean lowercase prefix helper derived from Full Name / fallback
CREATE OR REPLACE FUNCTION public.build_creator_handle_prefix(p_name text)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  v_first text;
  v_joined text;
  v_prefix text;
BEGIN
  v_first := regexp_replace(split_part(trim(COALESCE(p_name, '')), ' ', 1), '[^a-zA-Z0-9]', '', 'g');
  v_first := lower(v_first);

  IF char_length(v_first) < 3 THEN
    v_joined := lower(regexp_replace(COALESCE(p_name, ''), '[^a-zA-Z0-9]', '', 'g'));
    v_prefix := v_joined;
  ELSE
    v_prefix := v_first;
  END IF;

  v_prefix := regexp_replace(COALESCE(v_prefix, ''), '^-+|-+$', '', 'g');
  IF char_length(v_prefix) < 3 OR public.is_reserved_creator_handle(v_prefix) THEN
    v_prefix := 'creator';
  END IF;

  IF char_length(v_prefix) > 16 THEN
    v_prefix := substring(v_prefix FROM 1 FOR 16);
  END IF;

  RETURN v_prefix;
END;
$$;

-- 3. Atomic handle assignment + creator_profiles + payment_pages provisioning
CREATE OR REPLACE FUNCTION public.assign_permanent_creator_handle(
  p_user_id uuid,
  p_display_name text,
  p_preferred_handle text DEFAULT NULL
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing_handle text;
  v_prefix text;
  v_clean_name text;
  v_candidate text;
  v_assigned text;
  v_attempt int := 0;
  v_digits text;
  v_preferred text;
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'User ID is required to assign a permanent Creator Handle';
  END IF;

  -- Idempotent return if this UUID already owns a permanent handle
  SELECT ch.handle INTO v_existing_handle
  FROM public.creator_handles ch
  WHERE ch.user_id = p_user_id OR ch.original_user_id = p_user_id;

  IF v_existing_handle IS NOT NULL THEN
    v_assigned := v_existing_handle;
  ELSE
    v_clean_name := COALESCE(NULLIF(trim(COALESCE(p_display_name, '')), ''), 'Creator');
    IF char_length(v_clean_name) > 80 THEN
      v_clean_name := substring(v_clean_name FROM 1 FOR 80);
    END IF;

    v_preferred := lower(trim(COALESCE(p_preferred_handle, '')));
    IF v_preferred <> ''
      AND v_preferred ~ '^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$'
      AND NOT public.is_reserved_creator_handle(v_preferred)
    THEN
      INSERT INTO public.creator_handles (handle, original_user_id, user_id)
      VALUES (v_preferred, p_user_id, p_user_id)
      ON CONFLICT (lower(handle)) DO NOTHING
      RETURNING handle INTO v_assigned;
    END IF;

    IF v_assigned IS NULL THEN
      v_prefix := public.build_creator_handle_prefix(v_clean_name);
      WHILE v_attempt < 64 AND v_assigned IS NULL LOOP
        v_attempt := v_attempt + 1;
        IF v_attempt <= 48 THEN
          v_digits := ((floor(random() * 90000)::int) + 10000)::text;
        ELSE
          v_digits := ((floor(random() * 900000)::int) + 100000)::text;
        END IF;

        v_candidate := v_prefix || v_digits;
        IF char_length(v_candidate) > 30 THEN
          v_candidate := substring(v_prefix FROM 1 FOR (30 - char_length(v_digits))) || v_digits;
        END IF;

        IF NOT public.is_reserved_creator_handle(v_candidate) THEN
          INSERT INTO public.creator_handles (handle, original_user_id, user_id)
          VALUES (v_candidate, p_user_id, p_user_id)
          ON CONFLICT (lower(handle)) DO NOTHING
          RETURNING handle INTO v_assigned;
        END IF;
      END LOOP;
    END IF;

    IF v_assigned IS NULL THEN
      RAISE EXCEPTION 'Failed to generate unique permanent Creator Handle after % attempts', v_attempt;
    END IF;
  END IF;

  -- Provision creator_profiles and default payment_pages row atomically
  INSERT INTO public.creator_profiles (user_id, username, display_name, is_public)
  VALUES (
    p_user_id,
    v_assigned,
    COALESCE(NULLIF(trim(COALESCE(p_display_name, '')), ''), 'Creator'),
    false
  )
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.payment_pages (creator_id)
  SELECT cp.id
  FROM public.creator_profiles cp
  WHERE cp.user_id = p_user_id
  ON CONFLICT (creator_id) DO NOTHING;

  RETURN v_assigned;
END;
$$;

REVOKE ALL ON FUNCTION public.assign_permanent_creator_handle(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.assign_permanent_creator_handle(uuid, text, text) TO service_role;

-- 4. Update auth signup trigger to provision users, user_settings, creator_handles, creator_profiles, payment_pages
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_display_name text;
BEGIN
  INSERT INTO public.users (id, email, role, account_status)
  VALUES (NEW.id, COALESCE(NEW.email, ''), 'creator', 'active')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_settings (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  v_display_name := COALESCE(
    NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'full_name', '')), ''),
    NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'display_name', '')), ''),
    NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''),
    'Creator'
  );

  -- Always auto-generate a permanent handle on new signups (never trust client username on new registrations)
  PERFORM public.assign_permanent_creator_handle(NEW.id, v_display_name, NULL);

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_auth_user() FROM PUBLIC, anon, authenticated;

-- 5. Safe zero-loss backfill for existing creator_profiles and auth.users
UPDATE public.creator_profiles
SET username = lower(trim(username))
WHERE username <> lower(trim(username));

DO $$
DECLARE
  rec record;
  v_name text;
  v_preferred text;
BEGIN
  -- Preserve all existing creator_profiles handles in creator_handles
  FOR rec IN
    SELECT cp.user_id, cp.username
    FROM public.creator_profiles cp
    ORDER BY cp.created_at ASC
  LOOP
    INSERT INTO public.creator_handles (handle, original_user_id, user_id, created_at)
    VALUES (lower(trim(rec.username)), rec.user_id, rec.user_id, now())
    ON CONFLICT DO NOTHING;
  END LOOP;

  -- Backfill any existing auth.users lacking a creator_profiles row
  FOR rec IN
    SELECT
      au.id,
      au.email,
      au.raw_user_meta_data
    FROM auth.users au
    LEFT JOIN public.creator_profiles cp ON cp.user_id = au.id
    WHERE cp.id IS NULL
    ORDER BY au.created_at ASC
  LOOP
    INSERT INTO public.users (id, email, role, account_status)
    VALUES (rec.id, COALESCE(rec.email, ''), 'creator', 'active')
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO public.user_settings (user_id)
    VALUES (rec.id)
    ON CONFLICT (user_id) DO NOTHING;

    v_name := COALESCE(
      NULLIF(trim(COALESCE(rec.raw_user_meta_data->>'full_name', '')), ''),
      NULLIF(trim(COALESCE(rec.raw_user_meta_data->>'display_name', '')), ''),
      NULLIF(split_part(COALESCE(rec.email, ''), '@', 1), ''),
      'Creator'
    );
    v_preferred := NULLIF(lower(trim(COALESCE(rec.raw_user_meta_data->>'requested_username', ''))), '');

    PERFORM public.assign_permanent_creator_handle(rec.id, v_name, v_preferred);
  END LOOP;
END;
$$;

-- 6. Case-insensitive uniqueness, FK binding, and DB-level immutability on creator_profiles.username
CREATE UNIQUE INDEX IF NOT EXISTS uq_creator_profiles_username_ci
  ON public.creator_profiles (lower(username));

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'fk_creator_profiles_permanent_handle'
  ) THEN
    ALTER TABLE public.creator_profiles
      ADD CONSTRAINT fk_creator_profiles_permanent_handle
      FOREIGN KEY (username) REFERENCES public.creator_handles(handle);
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_creator_profile_username_immutable()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.username IS DISTINCT FROM OLD.username THEN
    RAISE EXCEPTION 'Creator Handle is permanent and cannot be changed';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_creator_profiles_immutable_username ON public.creator_profiles;
CREATE TRIGGER trg_creator_profiles_immutable_username
  BEFORE UPDATE ON public.creator_profiles
  FOR EACH ROW EXECUTE FUNCTION public.enforce_creator_profile_username_immutable();

-- Tighten RLS policies to block username changes and swap to private.is_admin()
DROP POLICY IF EXISTS "creator_profiles_update_own" ON public.creator_profiles;
CREATE POLICY "creator_profiles_update_own"
  ON public.creator_profiles FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND username = (SELECT cp.username FROM public.creator_profiles cp WHERE cp.id = creator_profiles.id)
  );

DROP POLICY IF EXISTS "creator_profiles_select_public_or_own" ON public.creator_profiles;
CREATE POLICY "creator_profiles_select_public_or_own"
  ON public.creator_profiles FOR SELECT
  USING (
    (SELECT auth.uid()) = user_id
    OR private.is_admin()
    OR (
      is_public = true
      AND EXISTS (
        SELECT 1 FROM public.users u
        WHERE u.id = creator_profiles.user_id
          AND u.account_status = 'active'
      )
    )
  );

DROP POLICY IF EXISTS "users_select_own_or_admin" ON public.users;
CREATE POLICY "users_select_own_or_admin"
  ON public.users FOR SELECT
  USING ((SELECT auth.uid()) = id OR private.is_admin());

DROP POLICY IF EXISTS "wallets_select_public_verified_or_own" ON public.wallets;
CREATE POLICY "wallets_select_public_verified_or_own"
  ON public.wallets FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.creator_profiles cp
      WHERE cp.id = wallets.creator_id
        AND (
          cp.user_id = (SELECT auth.uid())
          OR private.is_admin()
          OR (cp.is_public = true AND wallets.is_verified = true AND wallets.is_primary = true)
        )
    )
  );

DROP POLICY IF EXISTS "payment_pages_select_public_or_own" ON public.payment_pages;
CREATE POLICY "payment_pages_select_public_or_own"
  ON public.payment_pages FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.creator_profiles cp
      WHERE cp.id = payment_pages.creator_id
        AND (cp.user_id = (SELECT auth.uid()) OR cp.is_public = true OR private.is_admin())
    )
  );

DROP POLICY IF EXISTS "tip_options_select_public_or_own" ON public.tip_options;
CREATE POLICY "tip_options_select_public_or_own"
  ON public.tip_options FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.payment_pages pp
      JOIN public.creator_profiles cp ON cp.id = pp.creator_id
      WHERE pp.id = tip_options.payment_page_id
        AND (cp.user_id = (SELECT auth.uid()) OR (cp.is_public = true AND tip_options.is_active = true) OR private.is_admin())
    )
  );

DROP POLICY IF EXISTS "membership_plans_select_public_or_own" ON public.membership_plans;
CREATE POLICY "membership_plans_select_public_or_own"
  ON public.membership_plans FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.creator_profiles cp
      WHERE cp.id = membership_plans.creator_id
        AND (cp.user_id = (SELECT auth.uid()) OR (cp.is_public = true AND membership_plans.is_active = true) OR private.is_admin())
    )
  );

DROP POLICY IF EXISTS "payments_select_own_or_admin" ON public.payments;
CREATE POLICY "payments_select_own_or_admin"
  ON public.payments FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.creator_profiles cp
      WHERE cp.id = payments.creator_id AND cp.user_id = (SELECT auth.uid())
    )
    OR private.is_admin()
  );

DROP POLICY IF EXISTS "payment_events_select_own_or_admin" ON public.payment_events;
CREATE POLICY "payment_events_select_own_or_admin"
  ON public.payment_events FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.payments p
      JOIN public.creator_profiles cp ON cp.id = p.creator_id
      WHERE p.id = payment_events.payment_id AND cp.user_id = (SELECT auth.uid())
    )
    OR private.is_admin()
  );

DROP POLICY IF EXISTS "supporter_memberships_select_creator_or_admin" ON public.supporter_memberships;
CREATE POLICY "supporter_memberships_select_creator_or_admin"
  ON public.supporter_memberships FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.creator_profiles cp
      WHERE cp.id = supporter_memberships.creator_id AND cp.user_id = (SELECT auth.uid())
    )
    OR private.is_admin()
  );

DROP POLICY IF EXISTS "abuse_reports_admin_only" ON public.abuse_reports;
CREATE POLICY "abuse_reports_admin_only"
  ON public.abuse_reports FOR ALL
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

DROP POLICY IF EXISTS "admin_audit_logs_admin_read" ON public.admin_audit_logs;
CREATE POLICY "admin_audit_logs_admin_read"
  ON public.admin_audit_logs FOR SELECT
  USING (private.is_admin());

DROP POLICY IF EXISTS "wallet_verification_nonces_select_own" ON public.wallet_verification_nonces;
CREATE POLICY "wallet_verification_nonces_select_own"
  ON public.wallet_verification_nonces FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP FUNCTION IF EXISTS public.is_admin();
