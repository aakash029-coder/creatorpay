# Product Roadmap — CreatorPay

**Version:** 1.0 (Week 1, Day 1)  
**Horizon:** 6-Week MVP Build + Post-MVP Phases

---

## Phase 1: 6-Week MVP Build Plan

### Week 1 — Product Architecture & Design Foundation
- **Days 1–3:** Product requirements, competitor analysis, technical architecture, API spec, security architecture, PostgreSQL schema & Supabase RLS migrations.
- **Days 4–5:** Brand identity, `shadcn/ui` design system tokens, public website (`/`, `/features`, `/how-it-works`, `/pricing`, `/about`, `/faq`, `/login`, `/signup`).
- **Days 6–7:** Quality tooling (`eslint`, `prettier`, strict TS, env validation, error boundaries, Vitest setup), browser audit, `docs/WEEK_1_REPORT.md`.

### Week 2 — Frontend & Creator Dashboard (Demo Mode)
- **Days 8–10:** `/dashboard`, `/dashboard/profile`, and mobile-first `/creator/[username]` in clearly labeled Demo Mode.
- **Days 11–13:** Tip configuration UI, manual membership tier UI, QR code & link sharing tools.
- **Day 14:** Responsive browser audit (mobile, tablet, desktop) + `docs/WEEK_2_REPORT.md`.

### Week 3 — Authentication & Database Backend
- **Days 15–17:** Supabase Auth integration, SSR session middleware, PostgreSQL client, real creator profile CRUD with server-side authorization.
- **Days 18–20:** Public payment page backend (strict public field filtering), integer base-unit `payments` & `payment_events` data layer, live dashboard queries.
- **Day 21:** Independent backend & RLS security audit + `docs/WEEK_3_SECURITY_REPORT.md` + `docs/WEEK_3_REPORT.md`.

### Week 4 — Solana Wallet & USDC Payments (Devnet)
- **Days 22–24:** `@solana/kit` + Wallet Standard provider, signed-nonce wallet linking, centralized Devnet/Mainnet USDC mint verification module.
- **Days 25–27:** `TransferChecked` USDC payment flow, independent server-side transaction verification + atomic duplicate protection, verified payment history & notifications.
- **Day 28:** 15-scenario Solana security audit + `docs/SOLANA_SECURITY_AUDIT.md` + `docs/WEEK_4_REPORT.md`.

### Week 5 — Memberships, Analytics, Admin & Full QA
- **Days 29–31:** Manual monthly membership tracking & renewal UX, decimal-safe creator analytics + CSV export, safe embed widget & QR production polish.
- **Days 32–33:** Role-protected `/admin` dashboard, notification center & usability polish.
- **Days 34–35:** Full Vitest + Playwright E2E suite, security & performance audit (`docs/SECURITY_AUDIT.md`, `docs/PERFORMANCE_REPORT.md`, `docs/WEEK_5_REPORT.md`).

### Week 6 — Production Preparation, Open Source & Grant Package
- **Days 36–37:** Production environment checklist & Mainnet Beta readiness assessment (`docs/MAINNET_READINESS_REPORT.md`, gated on human approval).
- **Days 38–39:** Open-source repository preparation (`README.md`, `CONTRIBUTING.md`, `SECURITY.md`, issue/PR templates, license recommendation) and developer docs (`docs/INDEX.md`).
- **Days 40–42:** Honest grant application package (`docs/grant/`), demo script + screenshots, and final independent evaluation (`docs/FINAL_PRODUCT_REPORT.md`, `docs/FINAL_GRANT_READINESS_REPORT.md`, `docs/REMAINING_WORK.md`).

---

## Phase 2: Post-MVP Pilot & Validation (Weeks 7–10, Planned)
- Deploy to staging/production on Vercel + Supabase with creator pilot cohort on Devnet, then controlled Mainnet Beta after addressing all `MAINNET_READINESS_REPORT.md` blockers.
- Collect real creator and supporter usability feedback (validating Persona hypotheses).
- Evaluate optional Solana Actions / Blinks endpoint compatibility (`/api/actions/[username]`) so CreatorPay links also unfurl in Blink-compatible clients.

## Phase 3: Sustainable Growth (Beyond Week 10, Conditional on Pilot Traction)
- Optional Creator Pro features (custom domains, advanced supporter exports).
- Transactional email provider integration (Resend/Postmark adapter).
- Careful evaluation of fiat on-ramp partners or delegated recurring mechanisms only if user demand justifies the added UX and security surface.
