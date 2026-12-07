# CreatorPay — Solana Ecosystem Grant Application Package

**Project:** CreatorPay  
**Tagline:** *Your audience. Your money. One link.*  
**Stage:** Local MVP Complete (6-Week Build) · Pre-Launch / Pre-Staging  
**Integrity Notice:** This application contains **zero fabricated traction**. CreatorPay currently has **0 live users, \$0 live revenue, 0 live mainnet transactions, and 0 external partnerships**. Every capability described below reflects verified code, documentation, and local automated tests in this repository, while live cloud staging and live Devnet wallet-extension tests are explicitly separated as immediate next milestones.

---

## 1. Executive Summary

CreatorPay is an open-source, non-custodial monetization web application built on **Next.js (App Router)**, **Supabase (PostgreSQL + Auth + RLS)**, **@solana/kit**, and **Solana Wallet Standard** that lets independent creators accept **USDC** tips and manually renewed monthly supporter memberships via a single shareable link (`/creator/[username]`). Unlike Web2 creator platforms that deduct 5%–10% platform fees plus ~2.9% + \$0.30 card processing and cross-border FX markups—or gate creators behind Stripe/PayPal country availability—CreatorPay sends USDC directly peer-to-peer from a supporter's wallet into the creator's own verified Solana wallet using standard SPL Token `TransferChecked` instructions, with independent server-side Solana RPC verification.

Over a structured six-week engineering build, the repository reached full local MVP implementation (`39` Next.js routes, `5` PostgreSQL + RLS migration files, `5` Solana utility/verification modules, `47` Vitest unit/security tests, and `21` Playwright Chrome E2E tests), with **Mainnet explicitly locked** until live Devnet staging and browser wallet-extension testing are completed.

---

## 2. Problem Statement

Independent creators, open-source maintainers, educators, designers, and freelance developers selling digital goodwill to a global audience face three structural friction points on legacy Web2 platforms:

1. **Disproportionate Fee Stack on Small Tips:** On standard Web2 processors (~2.9% + \$0.30 card fee, plus +1%–2% FX conversion and 5%–10% platform cuts on Buy Me a Coffee or Patreon), a \$3–\$5 international tip loses a large percentage to fixed card overhead and platform fees (see [COMPETITOR_ANALYSIS.md](file:///Users/aakash/creatorpay/docs/COMPETITOR_ANALYSIS.md)).
2. **Geographic & Banking Gatekeeping:** Creators outside supported Stripe/PayPal regions—or solo creators who do not want to register a merchant entity—cannot easily publish a simple global tip link.
3. **Crypto Usability Gap:** Raw blockchain tools solve settlement cost and custody, but asking an everyday creator or supporter to paste a base58 public key, pick the right USDC mint, or trust unverified transfer confirmations creates anxiety and error risk. Meanwhile, Solana Pay is a protocol specification rather than a hosted creator profile, and enterprise checkouts target e-commerce merchants rather than individual creators.

---

## 3. Proposed Solution

CreatorPay packages direct Solana USDC transfers into a familiar, mobile-first creator storefront without taking custody of funds:

- **One Public Payment Page (`/creator/[username]`):** Creators publish a customizable profile with bio, social links, preset USDC tip buttons, min/max custom tip bounds, and optional supporter membership tiers.
- **Non-Custodial Direct Transfers:** Supporters connect any Wallet Standard-compatible Solana wallet, review the server-resolved creator address and exact USDC amount, and approve an SPL Token `TransferChecked` transaction directly to the creator's Associated Token Account (ATA).
- **Manual Monthly Memberships (No Silent Auto-Debit):** Supporters can join monthly tiers and see clear 30-day renewal dates, where every renewal requires fresh, explicit wallet approval.
- **Independent Server Verification & Receipts (`/receipt/[id]`):** The backend checks every submitted signature against Solana RPC to validate transaction finality, `meta.err === null`, official USDC mint address, 6 decimals, exact base-unit amount (`bigint`), expected creator ATA recipient, and unique `(network, transaction_signature)` idempotency before marking a payment `confirmed`.
- **Creator Dashboard & Embeds (`/dashboard`, `/embed/[username]`):** Creators get decimal-safe analytics, CSV gross-receipts export, notifications, downloadable QR codes, and iframe/button embeds.

---

## 4. Why Solana

1. **Sub-Cent Network Fees:** Makes \$1, \$3, and \$5 supporter tips economically practical compared to \$0.30+ fixed card fees or high-gas networks.
2. **Sub-Second to Few-Second Finality:** Supporters see transaction confirmation quickly inside the payment flow rather than waiting days for bank payouts.
3. **Modern Typed SDK & Wallet Standard Ecosystem:** `@solana/kit`, `@solana/react`, `@solana/kit-plugin-wallet`, and `@solana-program/token` cleanly separate RPC, signing, ATA derivation, and `TransferChecked` instruction building without requiring custom smart contracts.
4. **No Custom Program Needed for MVP:** Using native SPL Token `TransferChecked` keeps the on-chain attack surface minimal and avoids unnecessary contract audit overhead for direct peer-to-peer tips.

---

## 5. Why USDC

1. **Predictable Value for Creators & Supporters:** Independent creators budget rent, software, and living costs in stable USD value rather than volatile tokens.
2. **Strict Mint Verification Protects Against Spoofing:** CreatorPay enforces official Circle USDC mint addresses (`4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU` on Devnet; `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v` on Mainnet, `decimals = 6`) and rejects fake tokens even if named `"USDC"`.
3. **Integer Base-Unit Accounting:** All amounts in PostgreSQL and TypeScript are handled as 6-decimal integer base units (`bigint`, `1 USDC = 1_000_000`) to avoid floating-point rounding bugs.

---

## 6. Product Architecture

CreatorPay separates client UI, server validation, Supabase persistence, and Solana RPC verification so browser payloads are never trusted as financial truth:

```
Supporter Browser (Wallet Standard + @solana/kit)
   │
   ├── 1. POST /api/payments/intent ──► Server resolves creator wallet, USDC mint & exact base units from DB
   ├── 2. Wallet approves SPL TransferChecked (Supporter ATA ──► Creator Verified ATA)
   └── 3. POST /api/payments/verify ──► Backend queries Solana RPC + executes atomic SQL finalize_payment_verification()
```

- **Frontend:** Next.js App Router, TypeScript (`strict: true`), Tailwind CSS, shadcn/ui, light/dark modes, mobile-first public page.
- **Database & Auth:** Supabase Auth SSR (`proxy.ts`) + PostgreSQL with 5 sequential SQL migrations (`0001`–`0005`), Row Level Security (RLS) on every table, `payment_events` audit trail, and atomic PL/pgSQL finalization RPC (`0003_payment_verification_rpc.sql`).
- **Two Explicit Modes:**
  - **Demo Mode (`NEXT_PUBLIC_APP_MODE=demo`):** Local exploration backed by browser `localStorage` with clear Demo Mode banners.
  - **Production Mode (`NEXT_PUBLIC_APP_MODE=production`):** Requires Supabase credentials + Solana RPC; fails safely (`503`) when unconfigured rather than degrading into fake transactions.
  - **Mainnet Guard:** `NEXT_PUBLIC_ENABLE_MAINNET_PAYMENTS` defaults to `false` ([env.ts](file:///Users/aakash/creatorpay/lib/config/env.ts), [MAINNET_READINESS_REPORT.md](file:///Users/aakash/creatorpay/docs/MAINNET_READINESS_REPORT.md)).

*(Full architectural diagrams: [ARCHITECTURE_DIAGRAM.md](file:///Users/aakash/creatorpay/docs/ARCHITECTURE_DIAGRAM.md).)*

---

## 7. Target Customers (Hypotheses — Not Yet Validated With Live Users)

**Primary Initial Niche (Hypothesis):** Crypto-comfortable independent creators whose audiences already hold or can easily install a Solana wallet:
1. **Solana & Web3 Technical Educators / Tutorial Writers:** Publishing guides, templates, and newsletters who want a clean link-in-bio USDC tip & supporter page.
2. **Open-Source Maintainers & Indie Toolmakers:** Adding a CreatorPay badge or `/embed/[username]` widget to GitHub READMEs and docs sites.
3. **Digital Artists, Podcasters & Global Freelancers:** Creators in regions underserved by Stripe/PayPal who want direct USD-denominated support.

*Validation plan:* Onboarding the first 5–10 real creators on Devnet staging first, measuring setup completion time and actual supporter checkout drop-off, before marketing broadly.

---

## 8. Competitor Analysis

Summarized from verified pricing and documentation in [COMPETITOR_ANALYSIS.md](file:///Users/aakash/creatorpay/docs/COMPETITOR_ANALYSIS.md):

| Platform | Platform Cut | Processor / Network Fee | Direct Wallet Custody | Hosted Creator Storefront |
|---|---|---|---|---|
| **Ko-fi** | 0%–5% (or \$12/mo Gold) | ~2.9% + \$0.30 (Stripe/PayPal) + FX | No | Yes |
| **Buy Me a Coffee** | 5% flat | ~2.9% + \$0.30 (Stripe) + FX | No | Yes |
| **Patreon** | 10% standard | ~2.9% + \$0.30 + ~2.5% FX | No | Yes |
| **Stripe Payment Links** | 0% platform cut | 2.9%–4.4% + \$0.30 + FX | No | No (checkout link only) |
| **Solana Pay** | 0% (protocol) | Sub-cent SOL gas | Yes | No (protocol spec) |
| **Helio / Sphere** | Commercial pricing | Network fees | Yes | Merchant/B2B checkout focus |
| **CreatorPay (MVP)** | **0%** | **Sub-cent SOL gas** | **Yes (USDC `TransferChecked`)** | **Yes (`/creator/[username]`)** |

---

## 9. Differentiation

1. **Zero Platform Cut + Hosted Creator UX:** Combines Buy Me a Coffee-level creator page simplicity with direct, non-custodial USDC settlement.
2. **Open-Source Reference Architecture on `@solana/kit`:** One of the clean end-to-end Next.js App Router + Supabase RLS + `@solana/kit` + `TransferChecked` verification templates designed to be forked or self-hosted.
3. **Security-First Non-Custodial Guardrails:** Signed-nonce Ed25519 wallet ownership proof, strict official-mint allowlist, integer `bigint` math, and `UNIQUE (network, transaction_signature)` idempotency.
4. **Honest Membership UX:** Clearly states manual 30-day renewal instead of deceptive recurring-card metaphors.

---

## 10. Current Status (Strictly Verified Facts)

- **Implemented & Cloud-Connected (`ytouccfjpnzbwzvkwfxd` + `creatorpay-kappa.vercel.app`):**
  - Complete Next.js 16 frontend and API routes across public marketing, auth/permanent Creator Handles, `/dashboard/*`, `/creator/[username]`, `/receipt/[id]`, `/embed/[username]`, `/admin`, and supporter membership status/cancellation.
  - Live Supabase PostgreSQL schema (`0001`–`0007` applied on `ytouccfjpnzbwzvkwfxd`) with table-specific RLS policies, signed-nonce wallet auth (`Ed25519` via `@solana/kit`), `TransferChecked` builder, independent RPC verifier, batched analytics + CSV exporter (up to `10,000` most recent rows per request with explicit truncation notice), confidential abuse reporting, and rate limiter.
  - Automated checks verified across unit tests, security tests, production build, and Playwright Chrome UI walkthroughs (`tests/`, `e2e/`).
- **Not Yet Completed (Remaining Pre-Grant Milestones):**
  - Pushing the latest local MVP completion commits to GitHub and redeploying `https://creatorpay-kappa.vercel.app`.
  - Live browser wallet-extension signing (Phantom/Solflare) on Solana Devnet end-to-end against live Devnet RPC, plus live SMTP auth email testing.
  - Mainnet Beta payments remain locked (`false`) and unready until Devnet staging passes live verification.
  - **Live metrics:** 0 active creators, \$0 volume, 0 external contributors.

---

## 11. Proof of Work

All evidence currently lives in the local repository and can be audited directly:
- **Source Code:** Structured across `app/`, `components/`, `lib/`, and `supabase/migrations/`.
- **Security Test Coverage:** 15-scenario Solana payment & replay test matrix in [tests/week4-solana.test.ts](file:///Users/aakash/creatorpay/tests/week4-solana.test.ts) + auth/RLS boundary tests in [tests/week3-security.test.ts](file:///Users/aakash/creatorpay/tests/week3-security.test.ts).
- **Visual Verification:** 9 real Chromium screenshots captured in `docs/screenshots/` covering desktop light/dark, mobile menu, signup, creator dashboard, profile builder, sharing/QR tools, mobile public payment page, and creator analytics.
- **Engineering & Audit Documentation:** Full index in [docs/INDEX.md](file:///Users/aakash/creatorpay/docs/INDEX.md).

---

## 12. GitHub Repository Description

*(Recommended repository metadata when published publicly — repository is currently local and ready for initial push with founder review):*

- **Suggested Repo Name:** `creatorpay`
- **Short Bio / About:** `Open-source, non-custodial Solana USDC creator payment pages & supporter dashboard built with Next.js App Router, Supabase RLS, @solana/kit, and Wallet Standard.`
- **Topics:** `solana`, `usdc`, `solana-kit`, `wallet-standard`, `nextjs`, `supabase`, `creator-economy`, `open-source`, `payments`
- **Proposed License:** MIT License (see [LICENSE_RECOMMENDATION.md](file:///Users/aakash/creatorpay/docs/LICENSE_RECOMMENDATION.md))

---

## 13. Demo Outline

A step-by-step live and recorded demo guide is maintained in [DEMO_SCRIPT.md](file:///Users/aakash/creatorpay/docs/DEMO_SCRIPT.md):
1. **0:00–0:45 — Problem & Landing Page:** Show Web2 fee friction and CreatorPay value proposition (`/` light/dark, mobile responsive).
2. **0:45–1:45 — Creator Setup (Demo Mode / Staging):** Show profile customization, preset tip limits, monthly membership tier setup, QR code & embed generator (`/dashboard/profile`, `/dashboard/tips`, `/dashboard/sharing`).
3. **1:45–3:00 — Supporter Payment & Verification:** Show `/creator/[username]` mobile-first checkout, Wallet Standard connection, explicit recipient + USDC amount review, and transaction receipt (`/receipt/[id]`), clearly stating whether shown in Demo Mode or live Devnet.
4. **3:00–3:45 — Creator Analytics & Security Architecture:** Show decimal-safe analytics + CSV export (`/dashboard/analytics`), official USDC mint enforcement, and non-custodial design.

---

## 14. Technical Milestones (Post-Grant Execution Plan)

| Milestone | Scope | Objective Verification |
|---|---|---|
| **M1: Public Repo & Devnet Staging** | Publish MIT GitHub repo; provision Supabase + Vercel Devnet staging; run migrations `0001`–`0005`; configure authenticated Devnet RPC | Public GitHub URL; live staging URL; passing SQL migration + RLS smoke test |
| **M2: Live Devnet Wallet & E2E Proof** | Execute and document 10+ live Devnet transactions via Phantom & Solflare (tips, manual renewals, failed/wrong-mint/wrong-amount rejections) | Verifiable Solana Explorer Devnet tx signatures + recorded video demo |
| **M3: Production Hardening & Pilot** | Move rate limiter to Upstash/Redis; attach error monitoring; onboard 5–10 initial Devnet/pilot creators and collect candid feedback | Zero Sev-1 bugs; pilot feedback report; updated Mainnet Readiness Gate |
| **M4: Mainnet Beta Controlled Launch** | Complete external security check of live staging, enable `NEXT_PUBLIC_ENABLE_MAINNET_PAYMENTS=true` behind dedicated Mainnet RPC, and publish v1.0 release | Verified live Mainnet creator page & release tag |

---

## 15. 6-Week Build Progress Summary

- **Week 1:** Product spec, competitor analysis, system & security architecture, SQL schema + RLS + verification RPC migrations, Next.js foundation, design system, public pages.
- **Week 2:** Creator dashboard UI, profile builder, tip & membership configurators, QR/share tools, public `/creator/[username]` checkout UI, Demo Mode store.
- **Week 3:** Supabase SSR auth (`proxy.ts`), profile & payment DB helpers, Zod API layer, CSV export, rate limiter, Week 3 security audit.
- **Week 4:** `@solana/kit` & Wallet Standard connector, signed-nonce wallet ownership linking, `TransferChecked` builder, independent RPC verifier, `/receipt/[id]`, 15-scenario Solana security test suite.
- **Week 5:** Manual 30-day membership status/cancellation, decimal-safe analytics, safe `/embed/[username]` widget + security headers, `/admin` console, notification center, full QA.
- **Week 6:** Deployment guides, `.env.example`, Mainnet Readiness gate, OSS community files, developer docs index, grant package, demo materials, and independent final review.

---

## 16. Future Roadmap (Post-MVP)

1. **Multi-Creator Live Pilot & Devnet Staging Validation** (immediate priority before any new features).
2. **Solana Actions / Blinks Compatibility:** Optional Actions endpoint per `/creator/[username]` so links render inline inside compatible feeds.
3. **Creator Webhooks & Discord Role Sync:** Notify creators cleanly on verified USDC payment events without holding custody.
4. **Solana Pay QR Deep-Link Enhancements:** Mobile wallet deep-link QR formatting alongside hosted checkout.
5. **Custom Domains & Supporter Perks Gating:** Verify signed wallet ownership against recorded active memberships.

---

## 17. Open-Source Commitment

CreatorPay is committed to publishing the full application, database migrations, `@solana/kit` verification modules, and security test suites under a permissive **MIT License** ([LICENSE_RECOMMENDATION.md](file:///Users/aakash/creatorpay/docs/LICENSE_RECOMMENDATION.md)):
- Any creator or team can self-host CreatorPay free of SaaS lock-in.
- Other Solana builders can reuse the clean `TransferChecked` + atomic PostgreSQL verification pattern and 15-scenario Vitest audit suite as a reference implementation.
- Contribution guide, security disclosure policy (`SECURITY.md`), issue templates, and PR checklists are already in place.

---

## 18. Grant Funding Request

**Target Program Fit:** Early-stage / micro-grant tier (e.g., **Superteam Earn / Solana Foundation Builder Micro-Grant** — exact ask adjustable by founder to target program ceiling, e.g., **\$1,000–\$3,000 USDC** milestone-based micro-grant, `[Confirm final ask amount against target grant form]`):
- **Tranche 1 (50% upon M1 + M2):** Public GitHub release + live Supabase/Vercel Devnet staging + verifiable Solana Devnet transaction proofs across Phantom/Solflare.
- **Tranche 2 (50% upon M3):** Distributed rate-limiting/monitoring setup + documented live pilot with initial creators + Mainnet readiness review.

---

## 19. Budget Justification

| Category | Purpose | Estimated Allocation |
|---|---|---|
| **Solana RPC & Monitoring Infrastructure** | Dedicated authenticated Devnet/Mainnet RPC tier + production error tracking (6–12 months) | ~35% |
| **Hosting & Distributed Rate Limiting** | Vercel Pro / Supabase Pro / Upstash Redis for staging & pilot concurrency | ~35% |
| **Security Review & Live Wallet Testing** | Device/browser testing coverage, Devnet test ops, and third-party pre-Mainnet code review stipend | ~20% |
| **Documentation & Video Demo Production** | Domain (`creatorpay.*` if acquired), demo video assets, and open-source tutorial cleanup | ~10% |

*Founder note: No funds are requested for speculative marketing, token launches, or unverified headcount.*

---

## 20. Measurable Deliverables

1. Public MIT-licensed GitHub repository with CI running `lint`, `typecheck`, `test`, and `build`.
2. Deployed live Devnet staging web app with live Supabase PostgreSQL + Auth + RLS (`0001`–`0005` applied).
3. Verifiable list of **10+ live Solana Explorer Devnet transaction links** covering tips, memberships, and rejected invalid transactions.
4. Recorded 3-minute live Devnet demo walkthrough video showing Phantom/Solflare signing end-to-end.
5. Public pilot retrospective documenting onboarding metrics and feedback from initial real test creators (target: 5–10 creators).

---

## 21. Honest Weaknesses & Why a Reviewer Might Reject This Application Today

A diligent grant reviewer will immediately notice several real gaps if submitted today without completing live Devnet validation first:

1. **Latest Refactor Awaits Final Redeploy:** While GitHub, Supabase (`0001`–`0007`), and `https://creatorpay-kappa.vercel.app` exist, the newest local MVP features must be pushed and redeployed before external testing.
2. **Zero Live On-Chain Devnet Transaction Proof Yet:** All `TransferChecked` and RPC verifier logic passes unit tests and `@solana/kit` cryptographic primitives locally, but no real Phantom/Solflare signature has been broadcast on Solana Devnet yet.
3. **Zero Real Creators / Supporters / Traction:** Because the product has not launched publicly, customer demand and willingness of audiences to pay in USDC instead of cards remain **unproven assumptions**.
4. **Distribution & "Cold Start" Risk for Mainstream Creators:** Manual monthly renewals (by design in MVP) reduce retention compared to Stripe/Patreon auto-billing unless CreatorPay wins specifically among crypto-native creators first.
5. **Solo Beginner Founder Execution Risk:** While engineering discipline and security tests are strong, operating live Mainnet money flows requires disciplined incident response, RPC reliability, and external security review.

**Actionable Recommendation:** Push the final commits to GitHub, redeploy Vercel, test live email/wallet flows on Devnet, and attach **1 recorded Phantom Devnet end-to-end video + live Explorer links** *before* clicking Submit on external grant forms.
