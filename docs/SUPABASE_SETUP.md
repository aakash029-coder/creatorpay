# Supabase Setup Guide — CreatorPay

Use this guide when switching CreatorPay from local **Demo Mode** (`NEXT_PUBLIC_APP_MODE=demo`) to **Production Mode** (`NEXT_PUBLIC_APP_MODE=production`) with a free Supabase project.

---

## 1. Create a Free Supabase Project
1. Sign in to [supabase.com](https://supabase.com) and create a new project.
2. Under **Project Settings → API**, copy:
   - **Project URL** (`NEXT_PUBLIC_SUPABASE_URL`)
   - **anon public** key (`NEXT_PUBLIC_SUPABASE_ANON_KEY`)
   - **service_role** key (`SUPABASE_SERVICE_ROLE_KEY`) — **keep server-only, never prefix with `NEXT_PUBLIC_`**

---

## 2. Apply SQL Migrations (In Order)
Run each file in `supabase/migrations/` in the **Supabase SQL Editor** (or via `supabase db push` if using the CLI):
1. [0001_initial_schema.sql](file:///Users/aakash/creatorpay/supabase/migrations/0001_initial_schema.sql)
2. [0002_rls_policies.sql](file:///Users/aakash/creatorpay/supabase/migrations/0002_rls_policies.sql)
3. [0003_payment_verification_rpc.sql](file:///Users/aakash/creatorpay/supabase/migrations/0003_payment_verification_rpc.sql)
4. [0004_auth_bootstrap_and_payment_helpers.sql](file:///Users/aakash/creatorpay/supabase/migrations/0004_auth_bootstrap_and_payment_helpers.sql)
5. [0005_memberships_and_admin.sql](file:///Users/aakash/creatorpay/supabase/migrations/0005_memberships_and_admin.sql)
6. [0006_security_advisor_fixes.sql](file:///Users/aakash/creatorpay/supabase/migrations/0006_security_advisor_fixes.sql)

---

## 3. Configure Supabase Auth Redirect URLs
In **Authentication → URL Configuration**:
- **Site URL:** `http://localhost:3000` (local) or your Vercel production URL
- **Additional Redirect URLs:**
  - `http://localhost:3000/auth/callback`
  - `https://your-domain.vercel.app/auth/callback`

---

## 4. Configure `.env.local`
```env
NEXT_PUBLIC_APP_MODE=production
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_SOLANA_NETWORK=solana:devnet
NEXT_PUBLIC_SOLANA_RPC_URL=https://api.devnet.solana.com
SOLANA_RPC_URL=https://api.devnet.solana.com
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVICE_ROLE_KEY
```
