# CreatorPay

> **Your audience. Your money. One link.**  
> An open-source, non-custodial creator monetization platform for receiving direct **USDC** tips and manually renewed monthly supporter payments on **Solana**.

---

## Why CreatorPay?

Independent creators, educators, artists, and open-source developers often lose 8%–15%+ of small tips to combined Web2 platform fees, card processing fixed charges (`$0.30`), and cross-border FX spreads—or lack access to Stripe/PayPal altogether.

CreatorPay lets any creator publish a clean payment page (`/creator/[username]`) linked to their own Solana wallet:
- **0% platform fee & zero custody:** Supporters transfer genuine USDC straight to the creator's own wallet.
- **Explicit supporter approval:** Every tip and manual monthly membership renewal requires fresh supporter wallet approval.
- **Independent on-chain verification:** Server-side verification checks Solana RPC for transaction success, the official USDC mint (`6` decimals), destination ATA ownership, exact amount, and unique `(network, transaction_signature)` replay protection.

---

## Current Project Status (Honest Snapshot)

- **Implemented Locally & Tested:** Full Next.js App Router frontend, Demo Mode creator workspace, Production Mode Supabase Auth SSR & permanent Creator Handles (`0001`–`0007`), `@solana/kit` + Wallet Standard integration, signed-nonce wallet link/unlink, `TransferChecked` builder, independent RPC verifier, supporter membership status & signed cancellation UI, confidential abuse reporting UI, batched analytics + CSV export (up to `10,000` most recent records per request with explicit truncation notice), safe `/embed/[username]` widget, `/admin` console, Vitest unit/integration suite, and Playwright Chrome E2E suite.
- **Cloud & Live Verification Status:** Supabase production project (`ytouccfjpnzbwzvkwfxd`, migrations `0001`–`0007`) and Vercel staging (`https://creatorpay-kappa.vercel.app`) are provisioned; pushing the latest local commits, running live SMTP signup/login/reset, and executing live Phantom/Solflare Devnet USDC transactions remain before onboarding real creators. Mainnet Beta payments remain intentionally locked (`NEXT_PUBLIC_ENABLE_MAINNET_PAYMENTS=false`).

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router) + React 19 |
| Language | TypeScript (`strict: true`) |
| Styling & UI | Tailwind CSS v4 + `shadcn/ui` + `lucide-react` |
| Validation | Zod |
| Auth & Database | Supabase Auth (`@supabase/ssr`) + PostgreSQL with RLS |
| Solana SDK | `@solana/kit`, `@solana/react`, `@solana/kit-plugin-wallet`, `@solana/kit-plugin-rpc`, `@solana-program/token` |
| Testing | Vitest + Testing Library + Playwright |

---

## Quick Start (Local Demo Mode — Zero Cloud Keys Needed)

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Copy environment template:**
   ```bash
   cp .env.example .env.local
   ```
   By default, `NEXT_PUBLIC_APP_MODE=demo` runs locally with labeled sample data.
3. **Start the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).
4. **Run the full quality & test suite:**
   ```bash
   npm run lint
   npm run typecheck
   npm run test
   npm run build
   npm run test:e2e
   ```

---

## Documentation

Browse the full documentation map in [docs/INDEX.md](file:///Users/aakash/creatorpay/docs/INDEX.md).

- [AGENTS.md](file:///Users/aakash/creatorpay/AGENTS.md) — Engineering & security constitution
- [docs/ARCHITECTURE.md](file:///Users/aakash/creatorpay/docs/ARCHITECTURE.md) — System architecture
- [docs/LOCAL_DEVELOPMENT.md](file:///Users/aakash/creatorpay/docs/LOCAL_DEVELOPMENT.md) — Beginner-friendly local setup & troubleshooting
- [docs/SUPABASE_SETUP.md](file:///Users/aakash/creatorpay/docs/SUPABASE_SETUP.md) — Connecting Supabase PostgreSQL & Auth
- [docs/SOLANA_INTEGRATION.md](file:///Users/aakash/creatorpay/docs/SOLANA_INTEGRATION.md) — Wallet Standard & USDC `TransferChecked` verification
- [CONTRIBUTING.md](file:///Users/aakash/creatorpay/CONTRIBUTING.md) & [SECURITY.md](file:///Users/aakash/creatorpay/SECURITY.md)
