# Product Requirements Document (PRD) — CreatorPay

**Version:** 1.0 (Week 1, Day 1)  
**Tagline:** *Your audience. Your money. One link.*  
**Status:** Specification Phase (No application code written yet)

---

## 1. Executive Summary

CreatorPay is an open-source, non-custodial creator monetization platform built with Next.js, Supabase, and Solana (`@solana/kit` + Wallet Standard). It allows independent creators, artists, educators, developers, and freelancers to publish a single payment link (`/creator/[username]`) and accept direct **USDC** tips and manually renewed monthly supporter memberships straight into their own Solana wallet.

> [!NOTE]
> **Epistemic Hygiene:** Throughout this document, verified competitor capabilities and protocol facts are separated from **Founder Assumptions** and **Hypotheses to Validate**. No market size statistics or user interviews have been fabricated.

---

## 2. Problem Statement: Small Creators & International Payments

Small independent creators earning global micro-support (tips of \$2–\$25 or small monthly memberships) face structural friction on legacy Web2 payment platforms:

1. **Compounding Platform + Processor Fees (Verified):**
   - Legacy tip and membership tools typically charge a platform fee (e.g., 5% on Buy Me a Coffee; 0%–5% on Ko-fi free tier; 10% on Patreon's standard plan) **plus** card processing fees (~2.9% + \$0.30 USD per domestic transaction, and higher for cross-border cards and currency conversion).
   - On a \$5 tip, a \$0.30 fixed fee alone consumes 6% before percentage fees, platform cuts, or FX spreads.
2. **Cross-Border & FX Surcharges (Verified):**
   - Stripe Payment Links add international card surcharges (typically +1.5% in the US, ~4.3% base for international cards in markets like India) plus currency conversion fees (+1.0% to +2.0%), and local taxes on processing fees where applicable.
3. **Payout Delays & Geographic Restrictions (Verified / Assumption):**
   - *Verified:* Patreon processes standard monthly payouts on a monthly schedule (around the 5th of the month). Traditional processors restrict merchant availability by country or require business verification.
   - *Assumption (to validate via user interviews):* Many emerging-market independent creators (educators, open-source devs, digital artists) struggle with PayPal unavailability, high bank wire/FX spreads, or Stripe account restrictions.
4. **Website & Infrastructure Overhead (Assumption):**
   - Building a personal site, integrating checkout, handling webhooks, and reconciling supporter payments requires engineering effort most non-technical creators do not want to manage.

---

## 3. Opportunities for a Wallet-Native Payment Product

1. **Near-Zero Fixed Network Fees:** Solana settles USDC transfers directly wallet-to-wallet in ~1 second for fractions of a cent, making \$1–\$5 micro-tips economically viable without a \$0.30 base fee eating the payment.
2. **Direct Non-Custodial Settlement:** Funds land immediately in the creator's own Solana wallet—no platform holding periods, no middleman custody, and no forced minimum payout thresholds.
3. **Global Dollar-Denominated Settlement (USDC):** Creators and supporters transact in a widely used USD-denominated stablecoin without card network FX markups.
4. **Simple Creator Link Experience:** While Solana tools like Solana Pay, Dialect/Blinks, and MoonPay Commerce (Helio) exist, creators still benefit from a clean, dedicated profile page (bio, social links, preset tips, transparent membership tiers, dashboard analytics, QR sharing) that feels as approachable as Ko-fi or Buy Me a Coffee.

---

## 4. Value Proposition & Competitive Positioning

### Core Value Proposition
- **For Creators:** *"Launch a free, professional USDC payment page in minutes—keep 100% custody of your funds, verify every payment on-chain, and share one clean link everywhere."*
- **For Supporters:** *"Support your favorite creators directly in USDC with transparent amounts, zero hidden subscriptions, and explicit wallet approval for every payment."*

### Positioning
CreatorPay is **not** a generic crypto wallet UI, a DeFi trading app, or a complex merchant checkout SDK. It sits at the intersection of **Web2 creator-link simplicity** (Buy Me a Coffee / Ko-fi UX) and **Solana-native non-custodial USDC rails** (verified SPL `TransferChecked` transfers).

---

## 5. Functional Requirements (MVP)

### 5.1 Public Website & Auth
- **FR-1:** Public marketing pages (`/`, `/features`, `/how-it-works`, `/pricing`, `/about`, `/faq`) explaining CreatorPay clearly with labeled demo previews.
- **FR-2:** Email-based creator signup, login, email verification, password reset, and logout via Supabase Auth (`/login`, `/signup`).

### 5.2 Creator Profile & Wallet Setup
- **FR-3:** Creators manage a profile (`/dashboard/profile`) with display name, unique URL slug (`username`), profile/cover images, bio, category, social links (Website, Instagram, YouTube, X), and public visibility toggle.
- **FR-4:** Creators connect a Wallet Standard-compatible Solana wallet and prove ownership via a **signed nonce message** (no blockchain transaction required to link a wallet).

### 5.3 Public Creator Payment Page (`/creator/[username]`)
- **FR-5:** Displays creator avatar, name, bio, social links, verified public Solana wallet address, preset & custom USDC tip selector, optional support message, and active membership tiers.
- **FR-6:** Mobile-first, responsive layout with clear loading, unavailable/hidden, and error states.
- **FR-7:** Public pages never expose creator email addresses, auth tokens, or private settings.

### 5.4 Direct USDC Payment & Verification Flow
- **FR-8:** Supporter connects a Wallet Standard wallet, selects an amount (validated against creator min/max), reviews recipient wallet + exact USDC amount, and explicitly approves a `TransferChecked` transaction in their wallet.
- **FR-9:** Upon submission, the payment enters `submitted` (pending verification) status. Never show confirmed success before server verification.
- **FR-10:** Backend independently fetches the transaction from Solana RPC, validates network, official USDC mint, 6 decimals, destination wallet ownership, transferred base-unit amount, execution success (`err === null`), and uniqueness of `(network, transaction_signature)` before marking `confirmed`.

### 5.5 Supporter Memberships (Manual Renewal Only)
- **FR-11:** Creators define membership tiers (name, description, monthly suggested USDC amount, benefits, image, active/inactive status).
- **FR-12:** Supporters approve the initial payment explicitly; CreatorPay tracks start date, last payment date, suggested renewal date, and status, requiring fresh supporter wallet approval every month (explicitly labeled as manual renewal).

### 5.6 Creator Dashboard, Sharing & Admin
- **FR-13:** `/dashboard` shows independently verified totals (total USDC received, total tips, membership totals, unique supporters), earnings chart, recent transactions, page status, wallet status, notifications, and CSV export.
- **FR-14:** Sharing tools: copy link, downloadable QR code, Web Share API support, social copy templates, and safe embed button/widget.
- **FR-15:** Role-protected `/admin` dashboard for platform overview, verification failure monitoring, abuse reports, and error visibility (with server-side authorization and audit logging).

---

## 6. Non-Functional Requirements

- **NFR-1 (Security):** Non-custodial; zero private key handling; strict Supabase RLS; server-only service-role key; rate-limited public/verification endpoints.
- **NFR-2 (Financial Precision):** All USDC amounts stored and summed in integer base units (`bigint`, 6 decimals). Zero floating-point accounting.
- **NFR-3 (Accessibility & UX):** Light and dark mode, keyboard navigation, ARIA labels, skeleton loaders, and clear Demo vs. Production indicators.
- **NFR-4 (Reliability):** Automated Vitest unit/integration suite + Playwright E2E tests across mobile, tablet, and desktop viewports.

---

## 7. Potential Monetization Models (Post-MVP Options)

Because the MVP differentiator is **free-to-start** direct wallet-to-wallet payments with zero custom smart contracts, CreatorPay does not take a cut of MVP tips. Future sustainable options to evaluate after validating adoption:
1. **Optional Creator Pro Plan (SaaS):** Monthly subscription (e.g., paid in USDC or card) for custom domains, advanced supporter CRM exports, or custom branding removal. *(Assumption—unvalidated pricing)*
2. **Ecosystem / Grant Funding:** Open-source public goods grants (e.g., Solana Foundation / Superteam) during initial infrastructure buildout.
3. **Optional Supporter Platform Tip:** Voluntary, opt-in tip to CreatorPay at checkout (0% mandatory fee). *(Assumption—needs conversion testing)*

---

## 8. Product Risks & Assumptions

| Risk / Assumption | Type | Impact | Mitigation in 6-Week Plan |
|---|---|---|---|
| Supporters already hold USDC + small SOL for gas on Solana | Assumption | High | Clear onboarding guidance, Devnet testing first, explicit insufficient-SOL / insufficient-USDC error states. |
| Creators trust a hosted link with their public wallet | Assumption | Medium | Open-source codebase, non-custodial architecture, visible recipient wallet & Solana Explorer links. |
| Manual monthly renewal has lower retention than auto-debit | Known Tradeoff | Medium | Explicit MVP boundary; clear renewal dates and supporter history make manual renewal transparent and honest. |
| Fake "USDC" tokens or client-tampered amounts | Security Risk | Critical | Server-side `TransferChecked` verification against official mint address + atomic DB unique signature lock. |
| Beginner founder scope creep | Execution Risk | High | Strict 6-week MVP boundary; defer smart contracts, token swaps, and auto-billing. |
