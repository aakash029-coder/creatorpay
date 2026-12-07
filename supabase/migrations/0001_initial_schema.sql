-- CreatorPay Initial Schema Migration
-- Compatible with Supabase PostgreSQL (UTC timestamps, UUID primary keys, integer base units for USDC)

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Custom enums for strict domain integrity
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
    CREATE TYPE public.user_role AS ENUM ('creator', 'admin');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'account_status') THEN
    CREATE TYPE public.account_status AS ENUM ('active', 'suspended');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'solana_network') THEN
    CREATE TYPE public.solana_network AS ENUM ('solana:devnet', 'solana:mainnet');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'payment_type') THEN
    CREATE TYPE public.payment_type AS ENUM ('tip', 'membership');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'payment_status') THEN
    CREATE TYPE public.payment_status AS ENUM ('pending', 'submitted', 'confirmed', 'failed', 'rejected');
  END IF;
END
$$;

-- Shared updated_at trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 1. users (application user metadata linked to Supabase auth.users)
CREATE TABLE IF NOT EXISTS public.users (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  role public.user_role NOT NULL DEFAULT 'creator',
  account_status public.account_status NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2. creator_profiles (publicly discoverable creator page metadata - NO PII/email)
CREATE TABLE IF NOT EXISTS public.creator_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  username text NOT NULL UNIQUE,
  display_name text NOT NULL,
  bio text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'Creator',
  avatar_url text,
  cover_url text,
  website_url text,
  instagram_url text,
  youtube_url text,
  x_url text,
  is_public boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_username_format CHECK (username ~ '^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$'),
  CONSTRAINT chk_display_name_length CHECK (char_length(trim(display_name)) BETWEEN 1 AND 80),
  CONSTRAINT chk_bio_length CHECK (char_length(bio) <= 500)
);

CREATE INDEX IF NOT EXISTS idx_creator_profiles_username ON public.creator_profiles(username);
CREATE INDEX IF NOT EXISTS idx_creator_profiles_public ON public.creator_profiles(is_public) WHERE is_public = true;

CREATE TRIGGER trg_creator_profiles_updated_at
  BEFORE UPDATE ON public.creator_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. wallets (verified non-custodial Solana public addresses linked by creators)
CREATE TABLE IF NOT EXISTS public.wallets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id uuid NOT NULL REFERENCES public.creator_profiles(id) ON DELETE CASCADE,
  wallet_address text NOT NULL,
  network public.solana_network NOT NULL DEFAULT 'solana:devnet',
  label text NOT NULL DEFAULT 'Primary Wallet',
  is_verified boolean NOT NULL DEFAULT false,
  is_primary boolean NOT NULL DEFAULT false,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_wallet_address_base58 CHECK (wallet_address ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$'),
  CONSTRAINT uq_wallets_creator_address_network UNIQUE (creator_id, wallet_address, network)
);

-- Only one primary wallet per creator per network
CREATE UNIQUE INDEX IF NOT EXISTS uq_wallets_one_primary_per_creator_network
  ON public.wallets(creator_id, network)
  WHERE is_primary = true AND is_verified = true;

CREATE INDEX IF NOT EXISTS idx_wallets_creator_id ON public.wallets(creator_id);

CREATE TRIGGER trg_wallets_updated_at
  BEFORE UPDATE ON public.wallets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Single-use nonces for wallet ownership signature verification (prevents replay attacks)
CREATE TABLE IF NOT EXISTS public.wallet_verification_nonces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  wallet_address text NOT NULL,
  nonce text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_wallet_nonces_user_expires ON public.wallet_verification_nonces(user_id, expires_at);

-- 4. payment_pages (tip configuration & visibility settings per creator)
CREATE TABLE IF NOT EXISTS public.payment_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id uuid NOT NULL UNIQUE REFERENCES public.creator_profiles(id) ON DELETE CASCADE,
  tips_enabled boolean NOT NULL DEFAULT true,
  min_amount_base_units bigint NOT NULL DEFAULT 1000000,      -- 1.00 USDC
  max_amount_base_units bigint NOT NULL DEFAULT 1000000000,   -- 1,000.00 USDC
  default_amount_base_units bigint NOT NULL DEFAULT 5000000,  -- 5.00 USDC
  support_message text NOT NULL DEFAULT 'Thank you for supporting my work with USDC on Solana.',
  show_recent_transactions boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_min_positive CHECK (min_amount_base_units > 0),
  CONSTRAINT chk_max_gte_min CHECK (max_amount_base_units >= min_amount_base_units),
  CONSTRAINT chk_default_in_bounds CHECK (
    default_amount_base_units >= min_amount_base_units
    AND default_amount_base_units <= max_amount_base_units
  ),
  CONSTRAINT chk_support_message_length CHECK (char_length(support_message) <= 280)
);

CREATE TRIGGER trg_payment_pages_updated_at
  BEFORE UPDATE ON public.payment_pages
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5. tip_options (preset USDC tip buttons configured by creator)
CREATE TABLE IF NOT EXISTS public.tip_options (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_page_id uuid NOT NULL REFERENCES public.payment_pages(id) ON DELETE CASCADE,
  label text,
  amount_base_units bigint NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_tip_option_positive CHECK (amount_base_units > 0),
  CONSTRAINT uq_tip_option_amount UNIQUE (payment_page_id, amount_base_units)
);

CREATE INDEX IF NOT EXISTS idx_tip_options_page_sort ON public.tip_options(payment_page_id, sort_order);

CREATE TRIGGER trg_tip_options_updated_at
  BEFORE UPDATE ON public.tip_options
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 6. membership_plans (manual monthly supporter tiers - never auto-debited)
CREATE TABLE IF NOT EXISTS public.membership_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id uuid NOT NULL REFERENCES public.creator_profiles(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  monthly_amount_base_units bigint NOT NULL,
  benefits jsonb NOT NULL DEFAULT '[]'::jsonb,
  image_url text,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_membership_name_length CHECK (char_length(trim(name)) BETWEEN 1 AND 80),
  CONSTRAINT chk_membership_amount_positive CHECK (monthly_amount_base_units > 0),
  CONSTRAINT chk_membership_benefits_array CHECK (jsonb_typeof(benefits) = 'array')
);

CREATE INDEX IF NOT EXISTS idx_membership_plans_creator ON public.membership_plans(creator_id, is_active, sort_order);

CREATE TRIGGER trg_membership_plans_updated_at
  BEFORE UPDATE ON public.membership_plans
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 7. payments (verifiable USDC payment intents & confirmed records; base units only)
CREATE TABLE IF NOT EXISTS public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id uuid NOT NULL REFERENCES public.creator_profiles(id) ON DELETE RESTRICT,
  membership_plan_id uuid REFERENCES public.membership_plans(id) ON DELETE SET NULL,
  supporter_wallet_address text,
  creator_wallet_address text NOT NULL,
  token_mint_address text NOT NULL,
  amount_base_units bigint NOT NULL,
  token_decimals smallint NOT NULL DEFAULT 6,
  transaction_signature text,
  network public.solana_network NOT NULL DEFAULT 'solana:devnet',
  payment_type public.payment_type NOT NULL DEFAULT 'tip',
  status public.payment_status NOT NULL DEFAULT 'pending',
  supporter_note text,
  failure_reason text,
  confirmed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_payment_amount_positive CHECK (amount_base_units > 0),
  CONSTRAINT chk_payment_decimals_usdc CHECK (token_decimals = 6),
  CONSTRAINT chk_creator_wallet_base58 CHECK (creator_wallet_address ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$'),
  CONSTRAINT chk_supporter_wallet_base58 CHECK (
    supporter_wallet_address IS NULL OR supporter_wallet_address ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$'
  ),
  CONSTRAINT chk_supporter_note_length CHECK (supporter_note IS NULL OR char_length(supporter_note) <= 280),
  CONSTRAINT chk_confirmed_requires_signature_and_time CHECK (
    status <> 'confirmed' OR (transaction_signature IS NOT NULL AND confirmed_at IS NOT NULL)
  )
);

-- Critical duplicate transaction prevention across each Solana network
CREATE UNIQUE INDEX IF NOT EXISTS uq_payments_network_signature
  ON public.payments(network, transaction_signature)
  WHERE transaction_signature IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_payments_creator_status_created ON public.payments(creator_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payments_supporter_wallet ON public.payments(supporter_wallet_address) WHERE supporter_wallet_address IS NOT NULL;

CREATE TRIGGER trg_payments_updated_at
  BEFORE UPDATE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 8. payment_events (immutable audit trail of every payment verification state change)
CREATE TABLE IF NOT EXISTS public.payment_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id uuid NOT NULL REFERENCES public.payments(id) ON DELETE CASCADE,
  previous_status public.payment_status,
  new_status public.payment_status NOT NULL,
  event_source text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_payment_events_payment_created ON public.payment_events(payment_id, created_at ASC);

-- 9. notifications (creator in-app notification center)
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  payment_id uuid REFERENCES public.payments(id) ON DELETE SET NULL,
  type text NOT NULL,
  title text NOT NULL,
  message text NOT NULL,
  is_read boolean NOT NULL DEFAULT false,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_read_created ON public.notifications(user_id, is_read, created_at DESC);

-- 10. user_settings (per-account preferences; strictly private)
CREATE TABLE IF NOT EXISTS public.user_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  email_notifications_enabled boolean NOT NULL DEFAULT true,
  public_history_default boolean NOT NULL DEFAULT true,
  theme_preference text NOT NULL DEFAULT 'system',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_theme_preference CHECK (theme_preference IN ('system', 'light', 'dark'))
);

CREATE TRIGGER trg_user_settings_updated_at
  BEFORE UPDATE ON public.user_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
