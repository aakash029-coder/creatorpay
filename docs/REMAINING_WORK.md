# Remaining Work & Launch Roadmap — CreatorPay

**Last Updated:** 2026-12-06 (Week 6, Day 42)  
**Note for Founder:** Nothing below requires writing complex new product features—the MVP codebase is built. Follow these steps strictly in priority order (`P0` -> `P1` -> `P2` -> `P3`).

---

## Priority P0 — Before Publishing or Submitting Grants (1–2 Days)

- [ ] **P0.1 Initialize Git History & Push to GitHub:**
  - Add a standard `LICENSE` file (MIT recommended in [LICENSE_RECOMMENDATION.md](file:///Users/aakash/creatorpay/docs/LICENSE_RECOMMENDATION.md)).
  - Verify `git status` excludes `.env*`, `.next/`, `node_modules/`, and `test-results/`.
  - Create initial commits and push to a public GitHub repository (with founder approval).
- [ ] **P0.2 Add Simple GitHub Actions CI Workflow:**
  - Run `npm ci`, `npm run lint`, `npm run typecheck`, `npm run test`, and `npm run build` automatically on pull requests.
- [ ] **P0.3 Deploy Devnet Staging (Vercel + Supabase):**
  - Create a Supabase project, run `supabase/migrations/0001` through `0005` sequentially, configure redirect URLs for `/auth/callback`, and deploy to Vercel with `NEXT_PUBLIC_APP_MODE=production`, `NEXT_PUBLIC_SOLANA_NETWORK=solana:devnet`, and `NEXT_PUBLIC_ENABLE_MAINNET_PAYMENTS=false`.
- [ ] **P0.4 Execute Live Devnet End-to-End Test:**
  - Connect Phantom/Solflare on Devnet, sign the wallet-linking nonce on `/dashboard/profile`, complete at least 3 Devnet USDC tips + 1 monthly membership payment on `/creator/[username]`, verify `/receipt/[id]` links to Solana Explorer (`?cluster=devnet`), and record a 90s/3m demo video ([DEMO_SCRIPT.md](file:///Users/aakash/creatorpay/docs/DEMO_SCRIPT.md)).
- [ ] **P0.5 Fill Final Grant Links & Submit:**
  - Insert the live GitHub URL, staging URL, Demo Video URL, and Devnet Explorer tx links into [GRANT_APPLICATION.md](file:///Users/aakash/creatorpay/docs/grant/GRANT_APPLICATION.md).

---

## Priority P1 — Live Devnet Pilot With Real Creators (Weeks 7–8)

- [ ] **P1.1 Add Optional Real Transactional Email Sender (Resend / Postmark):** Connect payment receipt & renewal reminder emails using `lib/notifications/email-preview.ts` templates.
- [ ] **P1.2 Onboard 5–10 Early Pilot Creators on Devnet:** Observe real onboarding time, wallet-linking UX friction, and supporter mobile wallet flows; fix every discovered UX snag.
- [ ] **P1.3 Capture Live Extension & Receipt Screenshots:** Complete the pending items in [SCREENSHOT_CHECKLIST.md](file:///Users/aakash/creatorpay/docs/SCREENSHOT_CHECKLIST.md).

---

## Priority P2 — Required Before Unlocking Mainnet Beta (`NEXT_PUBLIC_ENABLE_MAINNET_PAYMENTS=true`)

- [ ] **P2.1 Provision Dedicated Production Solana RPC:** Set authenticated private Mainnet RPC credentials in server-only `SOLANA_RPC_URL`.
- [ ] **P2.2 Upgrade Rate Limiting to Distributed Store:** Replace in-memory `lib/security/rate-limit.ts` map with Upstash Redis (or equivalent) across multi-instance Vercel serverless functions.
- [ ] **P2.3 Connect Production Error Monitoring & Alerts:** Wire Sentry / structured log alerts for `5xx` errors, RPC timeouts, and payment verification anomalies.
- [ ] **P2.4 Re-Verify Live Supabase RLS & Independent Code Review:** Run an adversarial check on live Supabase RLS policies and have an external Solana developer inspect `/api/payments/verify` + `0003_payment_verification_rpc.sql` before setting `NEXT_PUBLIC_ENABLE_MAINNET_PAYMENTS=true`.

---

## Priority P3 — Post-MVP Roadmap Features (Only After Pilot Proof)

- [ ] Solana Actions / Blinks support for `/creator/[username]`.
- [ ] Creator webhooks & Discord/Telegram supporter notifications.
- [ ] Custom creator domains & verified supporter role/perk gating.
