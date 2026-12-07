# Technical Architecture — CreatorPay

**Version:** 1.0 (Week 1, Day 2)  
**Stack:** Next.js App Router · TypeScript (`strict`) · Tailwind CSS · `shadcn/ui` · Supabase Auth & PostgreSQL · `@solana/kit` + Wallet Standard · Zod · Vitest + Playwright

---

## 1. Architectural Overview

CreatorPay is a modular full-stack Next.js App Router application designed around **non-custodial direct Solana USDC transfers** and **server-verified payment accounting**.

```
src/ (or app/ root)
├── app/
│   ├── (marketing)/        # /, /features, /how-it-works, /pricing, /about, /faq
│   ├── (auth)/             # /login, /signup, /forgot-password, /auth/callback
│   ├── creator/[username]/ # Public mobile-first payment page + embed route
│   ├── dashboard/          # Protected creator workspace (overview, profile, tips, memberships, sharing, payments, notifications)
│   ├── admin/              # Server-authorized internal admin tools
│   └── api/                # Route Handlers (auth, profile, wallets, payments, memberships, notifications, admin, health)
├── components/
│   ├── ui/                 # shadcn/ui primitives
│   ├── layout/             # Navbars, footers, dashboard shell, theme toggle, demo banner
│   ├── shared/             # Status badges, loading skeletons, empty/error states, money formatters
│   ├── wallet/             # Wallet Standard connector & signed-nonce verification UI
│   ├── creator/            # Profile form, tip config, membership editor, QR/embed sharing
│   └── payment/            # Supporter checkout widget, TransferChecked builder, receipt view
├── lib/
│   ├── config/             # Typed env validation & Demo vs Production mode detection
│   ├── supabase/           # Browser client, SSR server client, service-role admin helper (server-only)
│   ├── solana/             # Network config, USDC mint verification, TransferChecked builder, RPC verifier
│   ├── validation/         # Shared Zod schemas (profiles, slugs, tips, memberships, payments, admin)
│   ├── money/              # Exact BigInt USDC base-unit (6 decimals) formatting & arithmetic
│   ├── demo/               # Clearly labeled local demo dataset & in-memory/cookie demo state
│   └── logging/            # Structured redacting logger (never logs keys, tokens, or emails unnecessarily)
└── supabase/migrations/    # Sequential PostgreSQL migrations & RLS policies
```

---

## 2. Architecture by Functional Area

### 2.1 Public Landing & Marketing Pages
- **Routes:** `/`, `/features`, `/how-it-works`, `/pricing`, `/about`, `/faq`.
- **Rendering:** Server Components (static/cached where possible) for fast load times and SEO metadata.
- **Interactive Previews:** Any sample creator card or live-looking preview on `/` is explicitly labeled as a **Demo Preview** and performs zero fake payment confirmations.

### 2.2 User Registration & Login
- **Routes:** `/login`, `/signup`, `/forgot-password`, `/auth/callback`.
- **Flow:** Supabase Auth handles password hashing, email verification links, and password resets. Next.js SSR middleware refreshes HTTP-only session cookies and redirects unauthenticated users away from `/dashboard/*` and `/admin/*`.
- **Demo Mode Fallback:** When `NEXT_PUBLIC_APP_MODE=demo` (or Supabase credentials are absent locally), creators can explore `/dashboard` via a clearly labeled local Demo Session without touching production paths.

### 2.3 Creator Dashboard
- **Route:** `/dashboard` (+ sub-routes `/dashboard/profile`, `/dashboard/tips`, `/dashboard/memberships`, `/dashboard/payments`, `/dashboard/sharing`, `/dashboard/notifications`).
- **Data Access:** Server Components load authenticated creator metrics exclusively from `confirmed` payments (`bigint` sums), supporter counts (`COUNT(DISTINCT supporter_wallet)`), page status, wallet link status, and notifications.

### 2.4 Creator Profile Management
- **Route:** `/dashboard/profile`.
- **Validation:** Zod validates `username` (lowercase alphanumeric + hyphens, 3–30 chars, reserved-word blocklist), display name, bio length, category, and social URLs (`https://` allowlist—blocking `javascript:` or malformed URLs).
- **Visibility:** `is_public` controls whether `/creator/[username]` is publicly reachable or shows an unavailable state.

### 2.5 Public Payment Pages & Embeds
- **Route:** `/creator/[username]` (plus `/embed/[username]` in Week 5).
- **Privacy Filter:** Uses an explicit public projection query (`id`, `username`, `display_name`, `avatar_url`, `cover_url`, `bio`, `category`, social links, verified primary `wallet_address`, `payment_page` tip config, active `membership_plans`, and optional anonymized/truncated public transaction history if enabled by the creator). Never returns `email`, `user_id`, or `user_settings`.

### 2.6 Wallet Connection & Ownership Linking
- **Connector:** `@solana/kit` + `@solana/kit-plugin-wallet` + `@solana/react` for Wallet Standard discovery (Phantom, Solflare, Backpack, etc.).
- **Wallet Linking (Creators):** Connecting a wallet only reads its public address. Linking it to a creator profile requires:
  1. `POST /api/wallets/nonce` -> server creates a random single-use challenge stored in `wallet_verification_nonces` (or signed short-lived state) expiring in 5 minutes.
  2. Creator signs the human-readable message via Wallet Standard `signMessage`.
  3. `POST /api/wallets/verify` -> server verifies the Ed25519 signature, consumes the nonce (preventing replay), and saves/activates the verified `wallets` record.

### 2.7 USDC Payment Creation
- **Client Flow:**
  1. Supporter selects tip amount (or active membership tier) on `/creator/[username]`.
  2. `POST /api/payments/intent` validates amount against server-side creator tip min/max (or membership tier price), loads the creator's **server-verified** destination wallet address, and creates a `payments` row in `pending` state returning an `intentId`, `destinationWallet`, `usdcMint`, `decimals: 6`, and `amountBaseUnits`.
  3. Client builds an SPL Token `TransferChecked` instruction using `@solana/kit` + `@solana-program/token` from the supporter's USDC ATA to the creator's USDC ATA (creating the destination ATA if needed only when explicitly supported/checked—handled cleanly with clear UX in Week 4).
  4. Supporter reviews recipient wallet + exact USDC amount and approves in their wallet.

### 2.8 Independent Transaction Verification
- **Server Flow (`POST /api/payments/verify`):**
  1. Client submits `{ intentId, transactionSignature }`.
  2. Server atomically transitions `pending` -> `submitted` (or validates existing `submitted` state) and logs a `payment_events` row.
  3. Server fetches the transaction from the configured Solana RPC (`getTransaction` with `jsonParsed` / `maxSupportedTransactionVersion: 0`).
  4. Server verifies:
     - `meta.err === null` (transaction succeeded on-chain).
     - Instruction / post-token-balance delta reflects the **exact official USDC mint** for the configured network (`solana:devnet` or `solana:mainnet`).
     - Decimals equal `6`.
     - Destination owner matches the creator's server-stored `destination_wallet` from the `payments` intent row.
     - Credited base-unit delta >= expected `amount_base_units` (exact match enforced for intents).
     - `(network, transaction_signature)` has not already been confirmed for any other payment.
  5. Server atomically marks `payments.status = 'confirmed'`, sets `confirmed_at`, logs `payment_events`, updates manual membership period if `payment_type = 'membership'`, and creates a creator `notifications` entry.

### 2.9 Payment History, Memberships, Notifications & Admin
- **Payment History:** Paginated server queries filtered by `status` (`confirmed`, `submitted`, `failed`, `rejected`), date range, and `payment_type` (`tip` | `membership`), plus CSV export using exact base-unit-to-decimal formatting.
- **Memberships (Manual Renewal):** `membership_plans` define tiers; `supporter_memberships` (added in Week 5 migration) track `start_date`, `last_payment_date`, `suggested_renewal_date`, and `status` (`active`, `due_for_renewal`, `cancelled`). Every renewal spawns a fresh `payments` intent requiring fresh supporter wallet approval.
- **Notifications:** In-app `notifications` table with unread count, read/unread toggles, and a local email-preview adapter (no paid email API required locally).
- **Admin Tools:** `/admin` gated by server-side `users.role = 'admin'` check + allowlist verification. Read-only view of platform metrics, verification failures, application error logs, and abuse report moderation; **cannot** edit `payments.amount_base_units`, forge signatures, or access wallet private keys.

---

## 3. Error Handling Strategy

- **API Responses:** Consistent JSON envelope:
  ```json
  { "ok": false, "error": { "code": "INVALID_USDC_MINT", "message": "Human-readable guidance" } }
  ```
- **UI Boundaries:** Root `error.tsx`, dashboard `error.tsx`, and `not-found.tsx` prevent unhandled crashes and avoid leaking stack traces in production.
- **Blockchain Errors:** Distinct user-friendly recovery states for `WALLET_NOT_INSTALLED`, `USER_REJECTED`, `WRONG_NETWORK`, `INSUFFICIENT_USDC`, `INSUFFICIENT_SOL_FOR_FEE`, `MISSING_TOKEN_ACCOUNT`, `TX_PENDING_CONFIRMATION`, and `VERIFICATION_FAILED`.

---

## 4. Demo vs. Production Environments

| Aspect | Demo Mode (`NEXT_PUBLIC_APP_MODE=demo`) | Production Mode (`NEXT_PUBLIC_APP_MODE=production`) |
|---|---|---|
| **When Active** | Local dev without Supabase creds or explicit `demo` flag | Deployed / configured with real Supabase + Solana RPC |
| **Banner & Labels** | Persistent subtle "Demo Mode — Sample Data" indicator | No demo banner; real live status |
| **Auth & DB** | Local demo session + deterministic sample creator fixtures | Supabase Auth SSR + Supabase PostgreSQL with RLS |
| **Payments** | Clearly labeled **Demo Simulation Preview** (never claims real on-chain USDC) | Real `@solana/kit` `TransferChecked` + server RPC verification |
| **Missing Env Vars** | Safely loads demo mode locally | Fails fast with clear server configuration error; never falls back to demo data |
