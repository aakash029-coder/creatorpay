# Contributing to CreatorPay

Thank you for helping make non-custodial USDC creator payments safer and easier to use!

---

## 1. Read the Project Constitution First
Before editing code, read [AGENTS.md](file:///Users/aakash/creatorpay/AGENTS.md) completely. All pull requests must uphold:
- Zero custody of user funds or private keys.
- Integer base-unit (`bigint`, 6 decimals) arithmetic for USDC—never floats.
- Official USDC mint validation and server-side transaction verification.
- Strict Row Level Security (RLS) on Supabase tables.
- Honest distinction between Demo Mode and Production Mode.

---

## 2. Local Setup & Verification Gate

```bash
npm install
cp .env.example .env.local
npm run dev
```

Before opening a pull request, confirm every check passes locally:
```bash
npm run lint
npm run typecheck
npm run test
npm run build
npm run test:e2e
```

---

## 3. Coding & Git Conventions
- Keep functions small, readable, and strictly typed (`strict: true`, avoid `any`).
- Validate all API inputs with Zod.
- Write small, focused commits (e.g., `feat(solana): verify ATA owner on Devnet`, `fix(ui): resolve mobile card overflow`).
- Never commit `.env`, `.env.local`, secrets, `node_modules/`, or `.next/`.
