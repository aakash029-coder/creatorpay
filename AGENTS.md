# AGENTS.md — CreatorPay Engineering & Product Constitution

> **Mandatory Instruction for Every Agent Session:**
> Read this entire file before modifying any code, configuration, or documentation in `/Users/aakash/creatorpay`.
> Keep this document updated whenever major architectural decisions change. Never overwrite existing project instructions without reviewing them first.

---

## 1. Product Vision

- **Project Name:** CreatorPay
- **Tagline:** *Your audience. Your money. One link.*
- **Mission:** Help independent creators, artists, educators, developers, and freelancers receive digital payments from global audiences using USDC on Solana—without building custom websites or managing payment infrastructure.
- **Founder Context:** The founder is the product owner and a beginner in software development and Solana. Agents act as the founding engineering team: explain technical decisions in clear, simple language, work autonomously on tasks that do not require credentials/approval, and never ask the founder to write code manually.

---

## 2. Product Requirements

### Creator Capabilities (MVP)
- Sign up, log in, reset password, verify email, and log out.
- Connect and verify ownership of a Solana wallet (signed nonce message; never private keys).
- Create and customize a public payment page at `/creator/[username]` with unique username validation.
- Configure preset & custom USDC tip amounts (with min, max, default, and support message).
- Configure supporter membership tiers with monthly suggested USDC amounts, benefits, and active/inactive status.
- Receive direct USDC payments into their own wallet.
- View independently verified transactions, supporter counts, decimal-safe earnings analytics, and notifications in `/dashboard`.
- Share their page via copyable link, downloadable QR code, Web Share API, and safe embed widgets.

### Supporter Capabilities (MVP)
- Visit a creator's public `/creator/[username]` page (mobile-first).
- Select a preset/custom USDC tip or a membership tier.
- Connect a Wallet Standard-compatible Solana wallet.
- Review recipient address and exact USDC amount, and explicitly approve the transaction in their wallet.
- Receive verifiable transaction confirmation and Solana Explorer links.
- Manually renew or cancel participation in monthly supporter memberships (explicit wallet approval required every month).

### Strict MVP Boundaries
- No automatic recurring billing or hidden payment authorizations.
- No custom smart contracts for basic direct USDC transfers.
- No speculative CreatorPay token.
- No custody of user funds.

---

## 3. Technology Stack

| Layer | Choice |
|---|---|
| Framework | Next.js (App Router) |
| Language | TypeScript (`strict: true`) |
| Styling | Tailwind CSS |
| UI Components | `shadcn/ui` |
| Validation | Zod |
| Database | Supabase PostgreSQL (with Row Level Security) |
| Authentication | Supabase Auth (server-side SSR session handling) |
| Blockchain SDK | `@solana/kit`, `@solana/react`, `@solana/kit-plugin-wallet`, `@solana-program/token` |
| Wallet Integration | Solana Wallet Standard |
| Token | Genuine USDC (`4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU` on Devnet; `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v` on Mainnet) |
| Testing | Vitest + Playwright |
| Package Manager | `npm` (keep `package-lock.json` updated) |
| Deployment Target | Vercel (app) + Supabase (DB/Auth) |

---

## 4. Architecture Principles

1. **Non-Custodial First:** Payments always move peer-to-peer from the supporter's wallet directly to the creator's own wallet.
2. **Server-Side Truth:** Public creator destination wallets, tip limits, membership amounts, and payment verification status are always resolved and enforced on the server—never trusted from browser payloads.
3. **Modular Layering:** Separate UI components (`components/`), domain/validation logic (`lib/`), Supabase server/browser clients (`lib/supabase/`), Solana utilities (`lib/solana/`), and API route handlers (`app/api/`).
4. **No Unnecessary Smart Contracts:** Standard SPL Token `TransferChecked` instructions handle direct USDC transfers cleanly.
5. **Graceful Failure:** Production mode must fail safely when required environment variables are missing. Never silently degrade production security into demo shortcuts.

---

## 5. Database Conventions

- **Primary Keys:** Use `UUID` (`gen_random_uuid()`).
- **Timestamps:** Store all timestamps as `timestamptz` in UTC (`DEFAULT now()`).
- **Money / Token Amounts:** Store USDC amounts as integer base units (`bigint`, where `1 USDC = 1_000_000` base units with `decimals = 6`). Never store monetary totals as `float`/`double`.
- **Foreign Keys & Indexes:** Enforce referential integrity with explicit `ON DELETE` rules and index lookup columns (`username`, `creator_id`, `status`, `transaction_signature`, `created_at`).
- **Duplicate Prevention:** Enforce a unique constraint on `(network, transaction_signature)` in `payments` so no on-chain transaction can ever be credited twice.
- **Audit Trail:** Record every payment status transition (`pending` -> `submitted` -> `confirmed` | `failed` | `rejected`) in `payment_events`.
- **Migrations:** All schema changes live in `supabase/migrations/` as sequential, idempotent/reviewable SQL files.
- **Row Level Security (RLS):** Enable RLS on every table. Never weaken RLS policies to make tests pass.

---

## 6. Security Rules

- Never request, store, log, or transmit private keys or seed phrases.
- Never expose `SUPABASE_SERVICE_ROLE_KEY` or other server secrets in client components (`"use client"`), `NEXT_PUBLIC_*` variables, or browser logs.
- Never trust `userId`, `creatorId`, `walletAddress`, `amount`, or `paymentStatus` supplied by the client for privileged mutations.
- Public endpoints (`/api/public/*`, `/creator/[username]`, embeds) must return only an explicit allowlist of public columns—never emails, auth tokens, private settings, or internal admin metadata.
- Admin routes (`/admin`, `/api/admin/*`) must enforce server-side role/allowlist authorization and log administrative actions.
- Validate all inputs with Zod at API boundaries; apply rate limiting on auth, nonce, upload, and verification endpoints.
- Wallet linking requires a signed message containing a single-use, time-bounded server nonce to prevent replay attacks.

---

## 7. Solana Integration Rules

- Use `@solana/kit` and Wallet Standard-compatible connectors (`@solana/kit-plugin-wallet` / `@solana/react`).
- Keep network configuration centralized and typed (`lib/solana/config.ts`) with strict separation between `solana:devnet` and `solana:mainnet`.
- Do not invent SDK methods; verify against official `@solana/kit` and `@solana-program/token` APIs.
- Always handle wallet not installed, connection rejected, wallet disconnected mid-flow, unsupported network, missing Associated Token Account (ATA), insufficient USDC balance, insufficient SOL for fees, and RPC timeouts cleanly.
- Never assume connecting a wallet proves ownership without cryptographic signature verification.
- Devnet must be validated and audited thoroughly before Mainnet Beta is ever enabled.

---

## 8. USDC Payment Verification Rules

- **Official Mints Only:**
  - Devnet: `4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU` (`decimals = 6`)
  - Mainnet: `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v` (`decimals = 6`)
- Reject any token whose mint address does not match the configured network's official USDC mint—even if its symbol or name is `"USDC"`.
- Construct payments using SPL Token `TransferChecked` (validating mint and decimals) to the creator's server-verified wallet ATA.
- **Independent Server Verification:** Before marking any payment `confirmed`, the backend must fetch the transaction from Solana RPC and verify:
  1. Transaction exists, is confirmed/finalized, and succeeded (`meta.err === null`).
  2. Correct configured network.
  3. Authentic USDC mint address and expected decimals (`6`).
  4. Destination token account belongs to the creator's server-stored verified wallet.
  5. Transferred base-unit amount matches the expected payment intent.
  6. Transaction signature has not already been credited in `payments`.
- Perform database credit/confirmation atomically so concurrent verification requests cannot double-count a transaction.

---

## 9. Frontend Design Rules

- **Aesthetic:** Minimalist, trustworthy, modern Web3 fintech. Avoid generic AI SaaS clutter, excessive neon gradients, or distracting animations.
- **Themes & Responsiveness:** Support both light and dark modes cleanly. Mobile-first design for `/creator/[username]` and responsive layouts across mobile, tablet, and desktop for all pages.
- **States:** Every data-driven view must implement explicit loading skeletons, empty states, and actionable error states.
- **Clarity & Honesty:**
  - Format USDC amounts consistently with clear currency labels (`USDC`).
  - Clearly label demo data as Demo Mode; never display fake live blockchain balances or fake confirmed payments.
  - Clearly state on membership tiers that monthly renewal is manual and requires fresh supporter wallet approval.
- **Accessibility:** Semantic HTML, keyboard navigation, visible focus rings, sufficient color contrast, and proper ARIA labels.

---

## 10. Testing Requirements

- **Unit & Integration Tests (Vitest):** Cover Zod schemas, decimal-safe USDC base-unit math, auth/RLS boundary helpers, duplicate payment prevention, and Solana transaction verification (valid USDC, wrong mint, fake USDC, wrong recipient, wrong amount, duplicate signature, failed/pending tx, replay attempts).
- **End-to-End & UI Tests (Playwright):** Verify public pages, dashboard flows, profile editor, public payment page, and responsive layouts across mobile, tablet, and desktop viewports.
- **Verification Gate:** Run `npm run lint`, `npm run typecheck`, `npm run test`, and `npm run build` after each milestone. Fix errors rather than hiding or suppressing them.

---

## 11. Coding Standards

- TypeScript `strict: true`; avoid `any` unless strictly justified and isolated.
- Keep functions small, single-purpose, and readable with early returns.
- Do not duplicate business logic across routes or components; share typed helpers in `lib/`.
- Validate external inputs with Zod; never silently swallow errors.
- Do not install unnecessary dependencies; keep `package-lock.json` in sync.

---

## 12. Environment Configuration

- Never commit `.env`, `.env.local`, or real secrets.
- Maintain `.env.example` documenting all required and optional variables (`NEXT_PUBLIC_APP_MODE`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SOLANA_NETWORK`, `SOLANA_RPC_URL`, `NEXT_PUBLIC_SOLANA_RPC_URL`, etc.).
- Validate environment variables at startup/access boundaries via a typed env helper.

---

## 13. Demo Versus Production Behavior

- **Demo Mode (`demo`):** Used locally when Supabase credentials are absent or when explicitly enabled for local UI exploration. Uses clearly labeled sample data, displays a visible Demo Mode banner, and **never** claims simulated actions are real on-chain USDC transactions.
- **Production Mode (`production`):** Requires valid Supabase credentials, server secret configuration, and Solana RPC configuration. Simulated transactions and hardcoded demo creator profiles are strictly disabled.

---

## 14. Git Conventions

- Keep commits small, focused, and descriptive (e.g., `feat(payments): add server-side transferChecked verifier`, `docs(week1): add database design and RLS migrations`).
- Never commit secrets, `.env*` local overrides, build artifacts (`.next/`), or `node_modules/`.
- Do not push to a remote repository without explicit founder approval.

---

## 15. Documentation Requirements

- Keep architecture, API, database, security, and weekly audit reports (`docs/WEEK_N_REPORT.md`) accurate and grounded in actual implemented code.
- Never document unimplemented features as live, and never invent users, revenue, partnerships, or transaction metrics.
- Distinguish verified facts from assumptions in all strategy and grant documents.

---

## 16. Prohibited Implementation Patterns

1. ❌ Storing or requesting wallet private keys or seed phrases.
2. ❌ Using floating-point numbers (`number` decimals) for payment accounting or database totals.
3. ❌ Trusting client-submitted payment status, recipient wallet, token name, or confirmed flags.
4. ❌ Treating a wallet connection alone as proof of wallet ownership (without signed nonce verification).
5. ❌ Implementing automatic recurring crypto transfers without per-payment wallet approval.
6. ❌ Deploying or writing custom smart contracts for basic direct USDC transfers.
7. ❌ Creating a speculative CreatorPay token.
8. ❌ Exposing `SUPABASE_SERVICE_ROLE_KEY`, user emails, or auth tokens on public routes.
9. ❌ Using simulated transactions or mock databases in production mode.
10. ❌ Claiming a milestone is complete without running checks and verifying in the browser.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
