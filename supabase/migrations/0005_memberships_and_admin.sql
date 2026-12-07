-- CreatorPay Week 5 Migration: Manual Supporter Memberships, Abuse Reports & Admin Audit Logs

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'supporter_membership_status') THEN
    CREATE TYPE public.supporter_membership_status AS ENUM ('active', 'due_for_renewal', 'cancelled');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'abuse_report_status') THEN
    CREATE TYPE public.abuse_report_status AS ENUM ('open', 'reviewed', 'dismissed');
  END IF;
END
$$;

-- 1. supporter_memberships (manual monthly renewals only — never auto-debited)
CREATE TABLE IF NOT EXISTS public.supporter_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id uuid NOT NULL REFERENCES public.creator_profiles(id) ON DELETE CASCADE,
  membership_plan_id uuid NOT NULL REFERENCES public.membership_plans(id) ON DELETE CASCADE,
  supporter_wallet_address text NOT NULL,
  last_payment_id uuid REFERENCES public.payments(id) ON DELETE SET NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  last_payment_at timestamptz NOT NULL DEFAULT now(),
  suggested_renewal_at timestamptz NOT NULL DEFAULT (now() + interval '30 days'),
  status public.supporter_membership_status NOT NULL DEFAULT 'active',
  cancelled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_sm_wallet_base58 CHECK (supporter_wallet_address ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$'),
  CONSTRAINT uq_sm_plan_supporter UNIQUE (membership_plan_id, supporter_wallet_address)
);

CREATE INDEX IF NOT EXISTS idx_sm_creator_status ON public.supporter_memberships(creator_id, status);
CREATE INDEX IF NOT EXISTS idx_sm_supporter ON public.supporter_memberships(supporter_wallet_address);

CREATE TRIGGER trg_supporter_memberships_updated_at
  BEFORE UPDATE ON public.supporter_memberships
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2. abuse_reports (moderation queue for /admin)
CREATE TABLE IF NOT EXISTS public.abuse_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id uuid NOT NULL REFERENCES public.creator_profiles(id) ON DELETE CASCADE,
  reason text NOT NULL,
  reporter_note text,
  status public.abuse_report_status NOT NULL DEFAULT 'open',
  reviewed_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_abuse_reason_length CHECK (char_length(trim(reason)) BETWEEN 3 AND 120)
);

CREATE INDEX IF NOT EXISTS idx_abuse_reports_status_created ON public.abuse_reports(status, created_at DESC);

CREATE TRIGGER trg_abuse_reports_updated_at
  BEFORE UPDATE ON public.abuse_reports
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. admin_audit_logs (immutable trail of administrative moderation actions)
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  action text NOT NULL,
  target_type text NOT NULL,
  target_id text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_created ON public.admin_audit_logs(created_at DESC);

-- Enable RLS
ALTER TABLE public.supporter_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.abuse_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

-- supporter_memberships: creator can read their own supporters; public reads filtered via API
CREATE POLICY "supporter_memberships_select_creator_or_admin"
  ON public.supporter_memberships FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.creator_profiles cp
      WHERE cp.id = supporter_memberships.creator_id AND cp.user_id = auth.uid()
    )
    OR public.is_admin()
  );

-- abuse_reports: strictly admin read/update; submissions go via rate-limited server endpoint
CREATE POLICY "abuse_reports_admin_only"
  ON public.abuse_reports FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- admin_audit_logs: strictly admin read; server writes only
CREATE POLICY "admin_audit_logs_admin_read"
  ON public.admin_audit_logs FOR SELECT
  USING (public.is_admin());
