# Production Readiness Checklist — CreatorPay

**Version:** 1.0 (Week 6, Day 36)

---

## Human Action Required Before Production Launch

- [ ] **Create Supabase Project:** Provision PostgreSQL + Auth and apply `supabase/migrations/0001`–`0005`.
- [ ] **Configure Auth Redirects:** Add production `/auth/callback` URL in Supabase Auth settings.
- [ ] **Create Admin Account:** Sign up with founder email, set `users.role = 'admin'` in Supabase SQL Editor, and set `ADMIN_ALLOWED_EMAILS`.
- [ ] **Configure Dedicated Solana RPC:** Replace public rate-limited RPC URLs with dedicated Devnet/Mainnet RPC keys in server env (`SOLANA_RPC_URL`).
- [ ] **Upgrade Rate Limiter (Multi-Instance):** Replace in-memory `Map` in `lib/security/rate-limit.ts` with Redis/Upstash if running across multiple serverless regions.
- [ ] **Configure Asset Storage:** Connect Supabase Storage bucket for creator avatars/covers instead of storing base64 data URLs.
- [ ] **Deploy to Vercel Staging (Devnet) & Execute Live End-to-End Test:** Complete at least one real Phantom/Solflare Devnet USDC transfer and verify `/receipt/[id]` + `/dashboard`.
- [ ] **Verify Security Headers:** Confirm `X-Frame-Options: DENY` on `/dashboard/*` and `/admin`, and `frame-ancestors *` on `/embed/*`.

---

## Automated Configuration Verified Locally

- [x] `tsconfig.json` `strict: true`
- [x] Typed `getPublicEnv()` / `getServerEnv()` failing safely when production secrets are missing
- [x] `poweredByHeader: false` and security headers in `next.config.ts`
- [x] Next.js 16 `proxy.ts` protecting `/dashboard/*` and `/admin/*`
- [x] Zero hardcoded secrets or `.env*` files tracked in Git
