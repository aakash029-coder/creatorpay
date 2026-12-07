# Deployment Guide — CreatorPay

**Version:** 1.0 (Week 6, Day 36)  
**Target Stack:** Vercel (Next.js App Router) + Supabase (Auth & PostgreSQL) + Solana Devnet -> Mainnet

---

## 1. Environments

| Environment | `NEXT_PUBLIC_APP_MODE` | `NEXT_PUBLIC_SOLANA_NETWORK` | Purpose |
|---|---|---|---|
| **Local Demo** | `demo` | `solana:devnet` | Zero-credential UI exploration & Playwright E2E |
| **Staging (Devnet)** | `production` | `solana:devnet` | Real Supabase Auth/RLS + real Devnet USDC wallet testing |
| **Production (Mainnet)** | `production` | `solana:mainnet` | Live USDC (blocked until [MAINNET_READINESS_REPORT.md](file:///Users/aakash/creatorpay/docs/MAINNET_READINESS_REPORT.md) clears) |

---

## 2. Step-by-Step Staging Deployment (Requires Founder Approval & Accounts)

1. **Supabase Project:**
   - Create a free Supabase project.
   - Apply SQL migrations `0001` through `0005` in order (see [SUPABASE_SETUP.md](file:///Users/aakash/creatorpay/docs/SUPABASE_SETUP.md)).
   - Configure **Authentication → URL Configuration** with your Vercel staging domain (`https://<app>.vercel.app/auth/callback`).
2. **Solana RPC:**
   - Use Devnet RPC (`https://api.devnet.solana.com` or a dedicated free-tier RPC provider like Helius/QuickNode Devnet).
   - Keep `NEXT_PUBLIC_ENABLE_MAINNET_PAYMENTS=false`.
3. **Vercel Project:**
   - Connect your GitHub repository.
   - Add environment variables (`NEXT_PUBLIC_APP_MODE=production`, `NEXT_PUBLIC_APP_URL`, Supabase keys, RPC URLs, `ADMIN_ALLOWED_EMAILS`).
   - Keep `SUPABASE_SERVICE_ROLE_KEY` and `SOLANA_RPC_URL` **unprefixed** (never `NEXT_PUBLIC_`).
4. **Post-Deploy Verification:**
   - Visit `/api/health` and confirm `{ ok: true, mode: "production", network: "solana:devnet" }`.
   - Test signup, email verification, signed-nonce wallet linking, and a real Devnet USDC tip.

---

## 3. Backup & Recovery Strategy

- Enable Supabase daily automated PostgreSQL backups (included on paid plans; for free tier, run scheduled `pg_dump` exports of `creator_profiles`, `payments`, `payment_events`, and `supporter_memberships`).
- Because CreatorPay is **non-custodial**, funds live in creators' own Solana wallets—database recovery never risks user custody.
