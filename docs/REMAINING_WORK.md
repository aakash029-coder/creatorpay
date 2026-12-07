# Remaining Work & Launch Roadmap — CreatorPay

**Last Updated:** 2026-12-07  
**Current Infrastructure State:**
- GitHub repository (`main`) + MIT `LICENSE` + GitHub Actions CI (`lint`, `typecheck`, `test`, `build`) are in place (`97d9774` + latest local MVP completion commits await push).
- Live Supabase project (`ytouccfjpnzbwzvkwfxd`) has migrations `0001` through `0007` applied (`@aakashgoswami` provisioned cleanly, pre-0007 backup exported).
- Live Vercel deployment (`https://creatorpay-kappa.vercel.app`) is online with verified `NEXT_PUBLIC_APP_URL` and server-side Supabase credentials, awaiting push/redeploy of the latest local MVP fixes.
- **Live traction:** `0` real external creators, `0` live on-chain payments verified yet, `NEXT_PUBLIC_ENABLE_MAINNET_PAYMENTS=false`.

---

## Completed MVP Features Ready to Deploy

- Supporter membership status lookup (`/api/public/memberships/status`) and wallet-signed cancellation UI with explicit confirmation (`/api/public/memberships/cancel`) on `/creator/[username]`.
- Creator supporter membership & 30-day manual renewal tracking in Production Mode (`/dashboard/memberships`).
- Creator verified wallet unlink flow (`DELETE /api/wallets/[id]`) with confirmation in `/dashboard/profile`.
- Confidential abuse report form (`POST /api/public/reports`) on public creator pages.
- Batched analytics & CSV export (`listAllCreatorPayments` in 200-row chunks up to `10,000` most recent records per request, with explicit `truncated` / header warnings) + paginated transaction ledger on `/dashboard/analytics`.
- Genuine Solana Explorer + receipt links on verified production transactions (`/creator/[username]`, `/dashboard`, `/dashboard/analytics`).
- Production `Mark All Read` in-app notifications (`PATCH /api/dashboard/notifications`) with clear separation from unconfigured outbound payment emails.

---

## Priority P0 — Live Devnet Verification & Grant Submission Blockers

- [ ] **P0.1 Push Latest Local Commits & Redeploy Vercel:**
  - Push latest `main` commits to GitHub so `https://creatorpay-kappa.vercel.app` serves `/api/health` diagnostics, simplified RLS queries, and all completed MVP UIs.
- [ ] **P0.2 Verify Supabase Auth URLs & Custom SMTP End-to-End:**
  - Confirm Supabase Auth `Site URL` (`https://creatorpay-kappa.vercel.app`), `Redirect URLs` (`/auth/callback`), and custom SMTP delivery by executing live signup verification, email/`@aakashgoswami` login, and password reset.
- [ ] **P0.3 Execute Live Devnet Solana Wallet Tests:**
  - Connect Phantom/Solflare on Devnet, sign the wallet-linking nonce on `/dashboard/profile`, complete at least 3 Devnet USDC tips + 1 monthly membership payment + 1 signed membership cancellation on `/creator/[username]`, verify `/receipt/[id]` + Solana Explorer (`?cluster=devnet`) links, and record a 90s–3m live demo video ([DEMO_SCRIPT.md](file:///Users/aakash/creatorpay/docs/DEMO_SCRIPT.md)).
- [ ] **P0.4 Finalize Grant Application Links:**
  - Add the public GitHub URL, live Vercel URL, Demo Video URL, and live Devnet Explorer transaction signatures into [GRANT_APPLICATION.md](file:///Users/aakash/creatorpay/docs/grant/GRANT_APPLICATION.md).

---

## Priority P1 — Live Devnet Pilot With Real Creators

- [ ] **P1.1 Add Optional Transactional Email Provider (Resend / Postmark):** Wire confirmed payment receipts & manual renewal reminders using `lib/notifications/email-preview.ts` templates.
- [ ] **P1.2 Move Avatar/Tier Uploads to Object Storage:** Replace base64 `data:image/*` profile/tier image strings with Supabase Storage bucket uploads.
- [ ] **P1.3 Enable Supabase Auth Leaked-Password Protection:** Turn on HaveIBeenPwned protection in Supabase Auth settings and promote/allowlist at least one admin account for `/admin`.
- [ ] **P1.4 Onboard 5–10 Early Pilot Creators on Devnet:** Measure onboarding friction and supporter mobile wallet UX.

---

## Priority P2 — Required Before Unlocking Mainnet Beta (`NEXT_PUBLIC_ENABLE_MAINNET_PAYMENTS=true`)

- [ ] **P2.1 Provision Dedicated Production Solana RPC:** Set authenticated private Mainnet RPC credentials in server-only `SOLANA_RPC_URL`.
- [ ] **P2.2 Upgrade Rate Limiting to Distributed Store:** Replace in-memory `lib/security/rate-limit.ts` map with Upstash Redis across multi-instance Vercel serverless functions.
- [ ] **P2.3 Connect Production Error Monitoring & Alerts:** Wire Sentry / structured alerts for `5xx` errors, RPC timeouts, and payment verification anomalies.
- [ ] **P2.4 Independent Security & RLS Review:** External Solana/Postgres review of `/api/payments/verify`, `0003_payment_verification_rpc.sql`, and live RLS before setting `NEXT_PUBLIC_ENABLE_MAINNET_PAYMENTS=true`.

---

## Priority P3 — Post-MVP Roadmap (Conditional on Pilot Demand)

- [ ] Solana Actions / Blinks (`/api/actions/[username]`).
- [ ] Creator webhooks & Discord/Telegram alerts.
- [ ] Custom domains & supporter perk gating.
