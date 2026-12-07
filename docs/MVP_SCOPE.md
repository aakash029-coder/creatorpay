# MVP Scope — CreatorPay

**Version:** 1.0 (Week 1, Day 1)  
**Constraint:** Small enough for a single beginner founder + AI engineering team to build, verify, and audit in 6 weeks without compromising security.

---

## 1. What Makes the MVP Complete

A creator can go from signup to sharing a verified public `/creator/[username]` link, and a supporter can send a genuine Devnet USDC payment that is **independently verified on Solana** and displayed in the creator's dashboard.

---

## 2. In-Scope Features (6-Week MVP)

### Foundation & Public Site (Week 1)
- Public landing page (`/`), `/features`, `/how-it-works`, `/pricing`, `/about`, `/faq`
- Light & dark theme design system (`shadcn/ui` + Tailwind CSS)
- Demo Mode vs. Production Mode boundary

### Creator Experience (Weeks 2–5)
- Email auth (`/signup`, `/login`, password reset, verification, protected `/dashboard`)
- Profile editor (`/dashboard/profile`) with unique `username`, avatar/cover, bio, category, social links, visibility toggle
- Wallet Standard connection + signed-nonce ownership verification
- Tip configuration (enable/disable, preset amounts, min/max/default USDC, support message)
- Membership tier configuration (name, description, monthly suggested USDC, benefits, image, active toggle)
- Dashboard analytics (verified USDC totals, unique supporters, tips vs. memberships, date filters, CSV export)
- Sharing tools (copy link, downloadable QR code, Web Share, social text templates, safe embed widget)
- Notification center (in-app notifications + read/unread state + local preview architecture)

### Supporter Experience (Weeks 2, 4, 5)
- Mobile-first `/creator/[username]` public payment page
- Preset & custom USDC tip selection
- Wallet Standard wallet connection & clear error states (not installed, rejected, disconnected, low SOL, low USDC, wrong network)
- Direct SPL Token `TransferChecked` USDC payment approval
- Server-verified confirmation receipt + Solana Explorer link
- Manual monthly membership flow (explicit approval every month, suggested renewal date, cancel participation)

### Security, Verification & Ops (Weeks 3–6)
- Supabase PostgreSQL schema + strict Row Level Security (RLS)
- Independent server-side Solana transaction verification (mint, decimals, recipient ATA, amount, status, duplicate signature lock)
- Role-protected `/admin` dashboard
- Vitest + Playwright automated tests
- Week 6 production checklist, Mainnet readiness assessment (no auto-deploy), open-source repo files, and honest grant package

---

## 3. Explicitly Postponed (Post-MVP)

1. **Automatic Recurring Subscriptions / Streaming Payments:** Requires delegated token approvals or custom smart contracts; postponed to keep MVP non-custodial and simple.
2. **Multi-Token Swaps (SOL / SPL -> USDC):** Supporters pay directly in genuine USDC in MVP.
3. **Custom Smart Contracts / Protocol Fee Splitters:** Direct wallet-to-wallet `TransferChecked` only.
4. **Fiat On-Ramps (Card/Apple Pay -> USDC):** Deferred until core USDC rail is proven.
5. **CreatorPay Token:** Explicitly prohibited in MVP principles.
6. **Custom Creator Domains (`tips.creator.com`):** Post-MVP Pro feature.
7. **Paid Transactional Email Service Requirement:** Local/in-app notification preview in MVP; email provider adapter documented for production.
8. **Automated Tax Calculation / Accounting Integrations:** CSV export only; analytics are never labeled as after-tax income.

---

## 4. MVP Definition of Done (Acceptance Gate)

The MVP is complete only when all **35 checklist items** in the CreatorPay acceptance tracker pass real code, automated tests (`lint`, `typecheck`, `vitest`, `playwright`, `build`), and live browser verification—with zero critical security vulnerabilities remaining.
