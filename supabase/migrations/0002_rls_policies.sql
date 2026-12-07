-- CreatorPay Row Level Security (RLS) Policies & Public Safe Projection

-- Enable RLS on all tables
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.creator_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallet_verification_nonces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tip_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.membership_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;

-- Helper: resolve whether current auth.uid() is an admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.users u
    WHERE u.id = auth.uid()
      AND u.role = 'admin'
      AND u.account_status = 'active'
  );
$$;

-- 1. users: private to owner (or admin read)
CREATE POLICY "users_select_own_or_admin"
  ON public.users FOR SELECT
  USING (auth.uid() = id OR public.is_admin());

CREATE POLICY "users_update_own"
  ON public.users FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id AND role = (SELECT role FROM public.users WHERE id = auth.uid()));

-- 2. creator_profiles: public profiles readable when active & is_public=true; full own control
CREATE POLICY "creator_profiles_select_public_or_own"
  ON public.creator_profiles FOR SELECT
  USING (
    auth.uid() = user_id
    OR public.is_admin()
    OR (
      is_public = true
      AND EXISTS (
        SELECT 1 FROM public.users u
        WHERE u.id = creator_profiles.user_id
          AND u.account_status = 'active'
      )
    )
  );

CREATE POLICY "creator_profiles_insert_own"
  ON public.creator_profiles FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "creator_profiles_update_own"
  ON public.creator_profiles FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 3. wallets: public verified primary wallet readable for active public creators; mutations only via verified server flows or owner read/delete
CREATE POLICY "wallets_select_public_verified_or_own"
  ON public.wallets FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.creator_profiles cp
      WHERE cp.id = wallets.creator_id
        AND (
          cp.user_id = auth.uid()
          OR public.is_admin()
          OR (cp.is_public = true AND wallets.is_verified = true AND wallets.is_primary = true)
        )
    )
  );

CREATE POLICY "wallets_delete_own"
  ON public.wallets FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.creator_profiles cp
      WHERE cp.id = wallets.creator_id AND cp.user_id = auth.uid()
    )
  );

-- Note: wallet INSERT/UPDATE with is_verified=true is intentionally restricted to server-side service_role after signed-nonce verification.

-- 4. wallet_verification_nonces: server-only via service_role (no direct browser policies)

-- 5. payment_pages: public read for public creators; owner full CRUD
CREATE POLICY "payment_pages_select_public_or_own"
  ON public.payment_pages FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.creator_profiles cp
      WHERE cp.id = payment_pages.creator_id
        AND (cp.user_id = auth.uid() OR cp.is_public = true OR public.is_admin())
    )
  );

CREATE POLICY "payment_pages_insert_own"
  ON public.payment_pages FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.creator_profiles cp
      WHERE cp.id = payment_pages.creator_id AND cp.user_id = auth.uid()
    )
  );

CREATE POLICY "payment_pages_update_own"
  ON public.payment_pages FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.creator_profiles cp
      WHERE cp.id = payment_pages.creator_id AND cp.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.creator_profiles cp
      WHERE cp.id = payment_pages.creator_id AND cp.user_id = auth.uid()
    )
  );

-- 6. tip_options: active options readable for public creators; owner full CRUD
CREATE POLICY "tip_options_select_public_or_own"
  ON public.tip_options FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.payment_pages pp
      JOIN public.creator_profiles cp ON cp.id = pp.creator_id
      WHERE pp.id = tip_options.payment_page_id
        AND (cp.user_id = auth.uid() OR (cp.is_public = true AND tip_options.is_active = true) OR public.is_admin())
    )
  );

CREATE POLICY "tip_options_manage_own"
  ON public.tip_options FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.payment_pages pp
      JOIN public.creator_profiles cp ON cp.id = pp.creator_id
      WHERE pp.id = tip_options.payment_page_id AND cp.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.payment_pages pp
      JOIN public.creator_profiles cp ON cp.id = pp.creator_id
      WHERE pp.id = tip_options.payment_page_id AND cp.user_id = auth.uid()
    )
  );

-- 7. membership_plans: active plans readable for public creators; owner full CRUD
CREATE POLICY "membership_plans_select_public_or_own"
  ON public.membership_plans FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.creator_profiles cp
      WHERE cp.id = membership_plans.creator_id
        AND (cp.user_id = auth.uid() OR (cp.is_public = true AND membership_plans.is_active = true) OR public.is_admin())
    )
  );

CREATE POLICY "membership_plans_manage_own"
  ON public.membership_plans FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.creator_profiles cp
      WHERE cp.id = membership_plans.creator_id AND cp.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.creator_profiles cp
      WHERE cp.id = membership_plans.creator_id AND cp.user_id = auth.uid()
    )
  );

-- 8. payments: creators can read ONLY their own payments; NO client INSERT/UPDATE/DELETE allowed!
CREATE POLICY "payments_select_own_or_admin"
  ON public.payments FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.creator_profiles cp
      WHERE cp.id = payments.creator_id AND cp.user_id = auth.uid()
    )
    OR public.is_admin()
  );

-- 9. payment_events: read-only for owning creator or admin; server writes only
CREATE POLICY "payment_events_select_own_or_admin"
  ON public.payment_events FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.payments p
      JOIN public.creator_profiles cp ON cp.id = p.creator_id
      WHERE p.id = payment_events.payment_id AND cp.user_id = auth.uid()
    )
    OR public.is_admin()
  );

-- 10. notifications: strictly own user
CREATE POLICY "notifications_select_own"
  ON public.notifications FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "notifications_update_own"
  ON public.notifications FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 11. user_settings: strictly own user
CREATE POLICY "user_settings_select_own"
  ON public.user_settings FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "user_settings_insert_own"
  ON public.user_settings FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "user_settings_update_own"
  ON public.user_settings FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
