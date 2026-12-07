# CreatorPay — Beginner-Friendly Product Walkthrough

Welcome to **CreatorPay**! This guide walks through every part of the application in plain language so first-time users, contributors, and evaluators understand what each screen does—and where **Demo Mode** ends and **Live Solana Devnet** begins.

---

## Part 1: What Mode Am I Using?

1. **Demo Mode (`NEXT_PUBLIC_APP_MODE=demo`)**
   - Works immediately after `npm run dev` with **no cloud accounts or crypto required**.
   - Displays a visible **Demo Mode** banner across the dashboard and public creator pages.
   - Saves edits in your browser's `localStorage` so you can test the UI end-to-end safely.
2. **Production / Staging Mode (`NEXT_PUBLIC_APP_MODE=production`)**
   - Uses real **Supabase Auth + PostgreSQL** and **Solana RPC** (locked to `solana:devnet` by default).
   - Never simulates payments or falls back to sample creator records.

---

## Part 2: The Creator Journey

1. **Sign Up & Auth (`/signup`, `/login`, `/forgot-password`, `/reset-password`)**
   - Creators sign up with email/password or reset passwords via Supabase Auth SSR routes.
2. **Customize Public Page (`/dashboard/profile`)**
   - Choose a unique `@username` (validated live against reserved routes and uniqueness rules), display name, tagline, bio, category, and social links.
   - Connect a Solana wallet and verify ownership by signing a single-use server nonce message (no private keys or seed phrases are ever requested).
3. **Configure Tips & Memberships (`/dashboard/tips`, `/dashboard/memberships`)**
   - Set preset USDC tip chips (stored cleanly in 6-decimal base units), custom min/max boundaries, and default support note.
   - Create optional monthly membership tiers with clear perks. Every card explicitly notes **manual monthly renewal** (supporters approve each month individually in their wallet).
4. **Share & Embed (`/dashboard/sharing`)**
   - Copy `/creator/[username]`, download a QR code PNG for posters/streams, invoke the native Web Share dialog on mobile, or copy iframe / button HTML snippets for `/embed/[username]`.
5. **Track Verified Income (`/dashboard`, `/dashboard/analytics`, `/dashboard/notifications`)**
   - Inspect time-bucketed gross receipts (`7d`, `30d`, `all`, daily/weekly/monthly), tip vs. membership splits, supporter counts, CSV exports, and payment notifications. Unconfirmed/failed attempts are excluded from confirmed earnings totals.

---

## Part 3: The Supporter Journey

1. **Visit `/creator/[username]` (Mobile-First)**
   - Supporters open one clean page showing the creator's bio, verified badge/status, preset & custom USDC tips, and optional monthly membership tiers.
2. **Review & Approve Payment**
   - Supporters connect a Wallet Standard wallet (e.g., Phantom or Solflare), inspect the server-verified recipient wallet and exact USDC amount, and sign an SPL Token `TransferChecked` transaction.
3. **Independent Verification & Receipt (`/receipt/[id]`)**
   - After signing, the browser sends the signature to `/api/payments/verify`.
   - The backend independently asks Solana RPC for that transaction and checks: confirmed status, `meta.err === null`, exact official USDC mint, 6 decimals, exact amount, and creator's ATA destination—before showing the receipt with a Solana Explorer link.
   - Membership supporters can check active renewal status or mark manual cancellation via `/api/public/memberships/status` and `/api/public/memberships/cancel`.

---

## Part 4: Safety & Moderation (`/admin`)

- Authorized admins listed via server-side allowlist (`ADMIN_EMAILS` / database role) inspect total platform stats, pause/suspend reported creator pages, and record every decision in `admin_audit_logs`.
- Public abuse reports from `/creator/[username]` flow into `/api/public/reports` without exposing sensitive internal emails or tokens.
