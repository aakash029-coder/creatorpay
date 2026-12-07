-- CreatorPay Migration 0007: Simplified Permanent Creator Handles & Table-Specific RLS
--
-- Goals:
--   1. Guarantee every creator has one permanent, immutable, globally unique (case-insensitive) Creator Handle.
--   2. Retain retired handles forever even if an account is deleted (ON DELETE SET NULL on creator_handles.user_id).
--   3. Eliminate public.is_admin() safely with zero DROP SCHEMA or CASCADE statements.
--      - Admin routes enforce authorization on the server using requireAdminUser() + service_role.
--      - Public pages use self-contained table-specific RLS (anon can read only public, non-suspended creator pages).
--   4. Safely backfill existing account d3282cc9-75cd-4f09-b7e1-7bf29bd5f198 ("Raghav Malhotra") -> @aakashgoswami.

-- 1. System reserved handles guard
CREATE OR REPLACE FUNCTION public.is_reserved_creator_handle(p_handle text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT pg_catalog.lower(pg_catalog.btrim(COALESCE(p_handle, ''))) = ANY (ARRAY[
    'admin', 'api', 'app', 'auth', 'creator', 'creators', 'dashboard',
    'demo', 'docs', 'embed', 'faq', 'features', 'forgot-password', 'health',
    'help', 'how-it-works', 'login', 'pricing', 'privacy', 'receipt',
    'reset-password', 'settings', 'signup', 'support', 'terms', 'wallet'
  ]);
$$;

-- 2. Immutable permanent Creator Handle registry (never releases handles on account deletion)
CREATE TABLE IF NOT EXISTS public.creator_handles (
  handle text PRIMARY KEY,
  original_user_id uuid NOT NULL UNIQUE,
  user_id uuid UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  retired_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT chk_creator_handle_format CHECK (handle ~ '^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$'),
  CONSTRAINT chk_creator_handle_lowercase CHECK (handle = pg_catalog.lower(handle)),
  CONSTRAINT chk_creator_handle_not_reserved CHECK (NOT public.is_reserved_creator_handle(handle))
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_creator_handles_handle_ci
  ON public.creator_handles (pg_catalog.lower(handle));

CREATE INDEX IF NOT EXISTS idx_creator_handles_user_id
  ON public.creator_handles (user_id)
  WHERE user_id IS NOT NULL;

ALTER TABLE public.creator_handles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "creator_handles_select_own" ON public.creator_handles;
CREATE POLICY "creator_handles_select_own"
  ON public.creator_handles FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- Enforce immutability and prevent deletion/recycling
CREATE OR REPLACE FUNCTION public.enforce_creator_handles_immutability()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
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

  -- When auth.users row is deleted, FK ON DELETE SET NULL clears user_id; preserve handle permanently.
  IF OLD.user_id IS NOT NULL AND NEW.user_id IS NULL THEN
    NEW.retired_at = COALESCE(NEW.retired_at, pg_catalog.now());
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_creator_handles_immutable ON public.creator_handles;
CREATE TRIGGER trg_creator_handles_immutable
  BEFORE UPDATE OR DELETE ON public.creator_handles
  FOR EACH ROW EXECUTE FUNCTION public.enforce_creator_handles_immutability();

-- 3. Self-contained suspension flag on creator_profiles so anon public reads never need cross-table RLS lookups on public.users
ALTER TABLE public.creator_profiles
  ADD COLUMN IF NOT EXISTS is_suspended boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.sync_creator_profile_suspension()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  UPDATE public.creator_profiles
  SET is_suspended = (NEW.account_status <> 'active'::public.account_status)
  WHERE user_id = NEW.id;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.sync_creator_profile_suspension() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_users_sync_creator_suspension ON public.users;
CREATE TRIGGER trg_users_sync_creator_suspension
  AFTER INSERT OR UPDATE OF account_status ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.sync_creator_profile_suspension();

-- Sync existing users' account_status -> creator_profiles.is_suspended cleanly
UPDATE public.creator_profiles cp
SET is_suspended = (u.account_status <> 'active'::public.account_status)
FROM public.users u
WHERE u.id = cp.user_id
  AND cp.is_suspended IS DISTINCT FROM (u.account_status <> 'active'::public.account_status);

-- 4. Prefix helper + atomic handle allocator
CREATE OR REPLACE FUNCTION public.build_creator_handle_prefix(p_name text)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
  v_first text;
  v_joined text;
  v_prefix text;
BEGIN
  v_first := pg_catalog.regexp_replace(
    pg_catalog.split_part(pg_catalog.btrim(COALESCE(p_name, '')), ' ', 1),
    '[^a-zA-Z0-9]',
    '',
    'g'
  );
  v_first := pg_catalog.lower(v_first);

  IF pg_catalog.char_length(v_first) < 3 THEN
    v_joined := pg_catalog.lower(
      pg_catalog.regexp_replace(COALESCE(p_name, ''), '[^a-zA-Z0-9]', '', 'g')
    );
    v_prefix := v_joined;
  ELSE
    v_prefix := v_first;
  END IF;

  v_prefix := pg_catalog.regexp_replace(COALESCE(v_prefix, ''), '^-+|-+$', '', 'g');
  IF pg_catalog.char_length(v_prefix) < 3 OR public.is_reserved_creator_handle(v_prefix) THEN
    v_prefix := 'creator';
  END IF;

  IF pg_catalog.char_length(v_prefix) > 16 THEN
    v_prefix := pg_catalog.substr(v_prefix, 1, 16);
  END IF;

  RETURN v_prefix;
END;
$$;

CREATE OR REPLACE FUNCTION public.assign_permanent_creator_handle(
  p_user_id uuid,
  p_display_name text,
  p_preferred_handle text DEFAULT NULL
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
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

  v_clean_name := COALESCE(NULLIF(pg_catalog.btrim(COALESCE(p_display_name, '')), ''), 'Creator');
  IF pg_catalog.char_length(v_clean_name) > 80 THEN
    v_clean_name := pg_catalog.substr(v_clean_name, 1, 80);
  END IF;

  -- Idempotent return if this UUID already owns a handle
  SELECT ch.handle INTO v_existing_handle
  FROM public.creator_handles ch
  WHERE ch.user_id = p_user_id OR ch.original_user_id = p_user_id;

  IF v_existing_handle IS NOT NULL THEN
    v_assigned := v_existing_handle;
  ELSE
    v_preferred := pg_catalog.lower(pg_catalog.btrim(COALESCE(p_preferred_handle, '')));
    IF v_preferred <> ''
      AND v_preferred ~ '^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$'
      AND NOT public.is_reserved_creator_handle(v_preferred)
    THEN
      INSERT INTO public.creator_handles (handle, original_user_id, user_id)
      VALUES (v_preferred, p_user_id, p_user_id)
      ON CONFLICT (pg_catalog.lower(handle)) DO NOTHING
      RETURNING handle INTO v_assigned;
    END IF;

    IF v_assigned IS NULL THEN
      v_prefix := public.build_creator_handle_prefix(v_clean_name);
      WHILE v_attempt < 64 AND v_assigned IS NULL LOOP
        v_attempt := v_attempt + 1;
        IF v_attempt <= 48 THEN
          v_digits := ((pg_catalog.floor(pg_catalog.random() * 90000)::int) + 10000)::text;
        ELSE
          v_digits := ((pg_catalog.floor(pg_catalog.random() * 900000)::int) + 100000)::text;
        END IF;

        v_candidate := v_prefix || v_digits;
        IF pg_catalog.char_length(v_candidate) > 30 THEN
          v_candidate := pg_catalog.substr(
            v_prefix, 1, (30 - pg_catalog.char_length(v_digits))
          ) || v_digits;
        END IF;

        IF NOT public.is_reserved_creator_handle(v_candidate) THEN
          INSERT INTO public.creator_handles (handle, original_user_id, user_id)
          VALUES (v_candidate, p_user_id, p_user_id)
          ON CONFLICT (pg_catalog.lower(handle)) DO NOTHING
          RETURNING handle INTO v_assigned;
        END IF;
      END LOOP;
    END IF;

    IF v_assigned IS NULL THEN
      RAISE EXCEPTION 'Failed to generate unique permanent Creator Handle after % attempts', v_attempt;
    END IF;
  END IF;

  INSERT INTO public.creator_profiles (user_id, username, display_name, is_public, is_suspended)
  VALUES (
    p_user_id,
    v_assigned,
    v_clean_name,
    false,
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

-- 5. Signup trigger provisioning users, settings, handle, profile, and default payment page atomically
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_display_name text;
BEGIN
  INSERT INTO public.users (id, email, role, account_status)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    'creator'::public.user_role,
    'active'::public.account_status
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_settings (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  v_display_name := COALESCE(
    NULLIF(pg_catalog.btrim(COALESCE(NEW.raw_user_meta_data->>'full_name', '')), ''),
    NULLIF(pg_catalog.btrim(COALESCE(NEW.raw_user_meta_data->>'display_name', '')), ''),
    NULLIF(pg_catalog.split_part(COALESCE(NEW.email, ''), '@', 1), ''),
    'Creator'
  );

  -- Always auto-generate a permanent handle on new signups
  PERFORM public.assign_permanent_creator_handle(NEW.id, v_display_name, NULL);

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_auth_user() FROM PUBLIC, anon, authenticated;

-- 6. Zero-loss backfill preserving existing profiles and assigning @aakashgoswami to existing user d3282cc9...
UPDATE public.creator_profiles
SET username = pg_catalog.lower(pg_catalog.btrim(username))
WHERE username <> pg_catalog.lower(pg_catalog.btrim(username));

DO $$
DECLARE
  rec record;
  v_name text;
  v_preferred text;
  v_assigned text;
BEGIN
  FOR rec IN
    SELECT cp.user_id, cp.username
    FROM public.creator_profiles cp
    ORDER BY cp.created_at ASC
  LOOP
    INSERT INTO public.creator_handles (handle, original_user_id, user_id, created_at)
    VALUES (
      pg_catalog.lower(pg_catalog.btrim(rec.username)),
      rec.user_id,
      rec.user_id,
      pg_catalog.now()
    )
    ON CONFLICT DO NOTHING;
  END LOOP;

  FOR rec IN
    SELECT au.id, au.email, au.raw_user_meta_data
    FROM auth.users au
    LEFT JOIN public.creator_profiles cp ON cp.user_id = au.id
    WHERE cp.id IS NULL
    ORDER BY au.created_at ASC
  LOOP
    INSERT INTO public.users (id, email, role, account_status)
    VALUES (
      rec.id,
      COALESCE(rec.email, ''),
      'creator'::public.user_role,
      'active'::public.account_status
    )
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO public.user_settings (user_id)
    VALUES (rec.id)
    ON CONFLICT (user_id) DO NOTHING;

    v_name := COALESCE(
      NULLIF(pg_catalog.btrim(COALESCE(rec.raw_user_meta_data->>'full_name', '')), ''),
      NULLIF(pg_catalog.btrim(COALESCE(rec.raw_user_meta_data->>'display_name', '')), ''),
      NULLIF(pg_catalog.split_part(COALESCE(rec.email, ''), '@', 1), ''),
      'Creator'
    );

    -- Deterministic pin for existing production user so @raghavXXXXX can never be generated for them
    IF rec.id = 'd3282cc9-75cd-4f09-b7e1-7bf29bd5f198'::uuid THEN
      v_preferred := 'aakashgoswami';
    ELSE
      v_preferred := NULLIF(
        pg_catalog.lower(pg_catalog.btrim(COALESCE(rec.raw_user_meta_data->>'requested_username', ''))),
        ''
      );
    END IF;

    v_assigned := public.assign_permanent_creator_handle(rec.id, v_name, v_preferred);

    IF rec.id = 'd3282cc9-75cd-4f09-b7e1-7bf29bd5f198'::uuid AND v_assigned <> 'aakashgoswami' THEN
      RAISE EXCEPTION 'Expected existing user to receive @aakashgoswami, got @%', v_assigned;
    END IF;
  END LOOP;
END;
$$;

-- 7. Enforce DB-level handle uniqueness, FK binding, and immutability on creator_profiles
CREATE UNIQUE INDEX IF NOT EXISTS uq_creator_profiles_username_ci
  ON public.creator_profiles (pg_catalog.lower(username));

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint
    WHERE conname = 'fk_creator_profiles_permanent_handle'
  ) THEN
    ALTER TABLE public.creator_profiles
      ADD CONSTRAINT fk_creator_profiles_permanent_handle
      FOREIGN KEY (username) REFERENCES public.creator_handles(handle);
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_creator_profile_immutability()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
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
  FOR EACH ROW EXECUTE FUNCTION public.enforce_creator_profile_immutability();

-- 8. Replace all RLS policies with table-specific, least-privilege rules and remove public.is_admin()

-- 8a. users (private PII; owners read/update non-privilege fields only)
DROP POLICY IF EXISTS "users_select_own_or_admin" ON public.users;
DROP POLICY IF EXISTS "users_select_own" ON public.users;
CREATE POLICY "users_select_own"
  ON public.users FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = id);

DROP POLICY IF EXISTS "users_update_own" ON public.users;
CREATE POLICY "users_update_own"
  ON public.users FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = id)
  WITH CHECK (
    (SELECT auth.uid()) = id
    AND role = (SELECT u.role FROM public.users u WHERE u.id = (SELECT auth.uid()))
    AND account_status = (SELECT u.account_status FROM public.users u WHERE u.id = (SELECT auth.uid()))
  );

-- 8b. creator_profiles (public read when active & is_public=true; owner full read/update with immutable handle & suspension)
DROP POLICY IF EXISTS "creator_profiles_select_public_or_own" ON public.creator_profiles;
DROP POLICY IF EXISTS "creator_profiles_select_public" ON public.creator_profiles;
DROP POLICY IF EXISTS "creator_profiles_select_own" ON public.creator_profiles;
CREATE POLICY "creator_profiles_select_public"
  ON public.creator_profiles FOR SELECT
  TO anon, authenticated
  USING (is_public = true AND is_suspended = false);

CREATE POLICY "creator_profiles_select_own"
  ON public.creator_profiles FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "creator_profiles_insert_own" ON public.creator_profiles;
CREATE POLICY "creator_profiles_insert_own"
  ON public.creator_profiles FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "creator_profiles_update_own" ON public.creator_profiles;
CREATE POLICY "creator_profiles_update_own"
  ON public.creator_profiles FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND username = (SELECT cp.username FROM public.creator_profiles cp WHERE cp.id = creator_profiles.id)
    AND is_suspended = (SELECT cp.is_suspended FROM public.creator_profiles cp WHERE cp.id = creator_profiles.id)
  );

-- 8c. wallets (public sees only verified primary wallet of public non-suspended creators; owner reads & deletes own)
DROP POLICY IF EXISTS "wallets_select_public_verified_or_own" ON public.wallets;
DROP POLICY IF EXISTS "wallets_select_public_verified" ON public.wallets;
DROP POLICY IF EXISTS "wallets_select_own" ON public.wallets;
CREATE POLICY "wallets_select_public_verified"
  ON public.wallets FOR SELECT
  TO anon, authenticated
  USING (
    is_verified = true
    AND is_primary = true
    AND EXISTS (
      SELECT 1 FROM public.creator_profiles cp
      WHERE cp.id = wallets.creator_id
        AND cp.is_public = true
        AND cp.is_suspended = false
    )
  );

CREATE POLICY "wallets_select_own"
  ON public.wallets FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.creator_profiles cp
      WHERE cp.id = wallets.creator_id AND cp.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "wallets_delete_own" ON public.wallets;
CREATE POLICY "wallets_delete_own"
  ON public.wallets FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.creator_profiles cp
      WHERE cp.id = wallets.creator_id AND cp.user_id = (SELECT auth.uid())
    )
  );

-- 8d. wallet_verification_nonces (read own nonces; server service_role writes only)
DROP POLICY IF EXISTS "wallet_verification_nonces_select_own" ON public.wallet_verification_nonces;
CREATE POLICY "wallet_verification_nonces_select_own"
  ON public.wallet_verification_nonces FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- 8e. payment_pages (public read for public active creators; owner CRUD)
DROP POLICY IF EXISTS "payment_pages_select_public_or_own" ON public.payment_pages;
DROP POLICY IF EXISTS "payment_pages_select_public" ON public.payment_pages;
DROP POLICY IF EXISTS "payment_pages_select_own" ON public.payment_pages;
CREATE POLICY "payment_pages_select_public"
  ON public.payment_pages FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.creator_profiles cp
      WHERE cp.id = payment_pages.creator_id
        AND cp.is_public = true
        AND cp.is_suspended = false
    )
  );

CREATE POLICY "payment_pages_select_own"
  ON public.payment_pages FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.creator_profiles cp
      WHERE cp.id = payment_pages.creator_id AND cp.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "payment_pages_insert_own" ON public.payment_pages;
CREATE POLICY "payment_pages_insert_own"
  ON public.payment_pages FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.creator_profiles cp
      WHERE cp.id = payment_pages.creator_id AND cp.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "payment_pages_update_own" ON public.payment_pages;
CREATE POLICY "payment_pages_update_own"
  ON public.payment_pages FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.creator_profiles cp
      WHERE cp.id = payment_pages.creator_id AND cp.user_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.creator_profiles cp
      WHERE cp.id = payment_pages.creator_id AND cp.user_id = (SELECT auth.uid())
    )
  );

-- 8f. tip_options (public read for active options on public pages; owner full CRUD)
DROP POLICY IF EXISTS "tip_options_select_public_or_own" ON public.tip_options;
DROP POLICY IF EXISTS "tip_options_select_public" ON public.tip_options;
CREATE POLICY "tip_options_select_public"
  ON public.tip_options FOR SELECT
  TO anon, authenticated
  USING (
    is_active = true
    AND EXISTS (
      SELECT 1 FROM public.payment_pages pp
      JOIN public.creator_profiles cp ON cp.id = pp.creator_id
      WHERE pp.id = tip_options.payment_page_id
        AND cp.is_public = true
        AND cp.is_suspended = false
    )
  );

DROP POLICY IF EXISTS "tip_options_manage_own" ON public.tip_options;
CREATE POLICY "tip_options_manage_own"
  ON public.tip_options FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.payment_pages pp
      JOIN public.creator_profiles cp ON cp.id = pp.creator_id
      WHERE pp.id = tip_options.payment_page_id AND cp.user_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.payment_pages pp
      JOIN public.creator_profiles cp ON cp.id = pp.creator_id
      WHERE pp.id = tip_options.payment_page_id AND cp.user_id = (SELECT auth.uid())
    )
  );

-- 8g. membership_plans (public read for active tiers on public pages; owner full CRUD)
DROP POLICY IF EXISTS "membership_plans_select_public_or_own" ON public.membership_plans;
DROP POLICY IF EXISTS "membership_plans_select_public" ON public.membership_plans;
CREATE POLICY "membership_plans_select_public"
  ON public.membership_plans FOR SELECT
  TO anon, authenticated
  USING (
    is_active = true
    AND EXISTS (
      SELECT 1 FROM public.creator_profiles cp
      WHERE cp.id = membership_plans.creator_id
        AND cp.is_public = true
        AND cp.is_suspended = false
    )
  );

DROP POLICY IF EXISTS "membership_plans_manage_own" ON public.membership_plans;
CREATE POLICY "membership_plans_manage_own"
  ON public.membership_plans FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.creator_profiles cp
      WHERE cp.id = membership_plans.creator_id AND cp.user_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.creator_profiles cp
      WHERE cp.id = membership_plans.creator_id AND cp.user_id = (SELECT auth.uid())
    )
  );

-- 8h. payments & payment_events (creator read-only for own rows; server service_role writes only)
DROP POLICY IF EXISTS "payments_select_own_or_admin" ON public.payments;
DROP POLICY IF EXISTS "payments_select_own" ON public.payments;
CREATE POLICY "payments_select_own"
  ON public.payments FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.creator_profiles cp
      WHERE cp.id = payments.creator_id AND cp.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "payment_events_select_own_or_admin" ON public.payment_events;
DROP POLICY IF EXISTS "payment_events_select_own" ON public.payment_events;
CREATE POLICY "payment_events_select_own"
  ON public.payment_events FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.payments p
      JOIN public.creator_profiles cp ON cp.id = p.creator_id
      WHERE p.id = payment_events.payment_id AND cp.user_id = (SELECT auth.uid())
    )
  );

-- 8i. supporter_memberships (creator read-only for own supporters; wallet-signed cancel via server service_role)
DROP POLICY IF EXISTS "supporter_memberships_select_creator_or_admin" ON public.supporter_memberships;
DROP POLICY IF EXISTS "supporter_memberships_select_creator" ON public.supporter_memberships;
CREATE POLICY "supporter_memberships_select_creator"
  ON public.supporter_memberships FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.creator_profiles cp
      WHERE cp.id = supporter_memberships.creator_id AND cp.user_id = (SELECT auth.uid())
    )
  );

-- 8j. notifications & user_settings (strictly own authenticated user)
DROP POLICY IF EXISTS "notifications_select_own" ON public.notifications;
CREATE POLICY "notifications_select_own"
  ON public.notifications FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "notifications_update_own" ON public.notifications;
CREATE POLICY "notifications_update_own"
  ON public.notifications FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "user_settings_select_own" ON public.user_settings;
CREATE POLICY "user_settings_select_own"
  ON public.user_settings FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "user_settings_insert_own" ON public.user_settings;
CREATE POLICY "user_settings_insert_own"
  ON public.user_settings FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "user_settings_update_own" ON public.user_settings;
CREATE POLICY "user_settings_update_own"
  ON public.user_settings FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- 8k. abuse_reports & admin_audit_logs: strictly server-side (service_role only; zero browser policies needed)
DROP POLICY IF EXISTS "abuse_reports_admin_only" ON public.abuse_reports;
DROP POLICY IF EXISTS "admin_audit_logs_admin_read" ON public.admin_audit_logs;

-- 9. Safe, non-cascading removal of obsolete public.is_admin() ONLY (never drops any schema)
DROP FUNCTION IF EXISTS public.is_admin();

-- Preserves private schema and unrelated objects; removes private.is_admin() only if that exact function exists with zero dependents
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_catalog.pg_proc p
    JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'private' AND p.proname = 'is_admin'
  ) THEN
    DROP FUNCTION private.is_admin();
  END IF;
END;
$$;
