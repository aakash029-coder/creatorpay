# Design System — CreatorPay

**Version:** 1.0 (Week 1, Day 4)  
**Source of Truth:** [brand.md](file:///Users/aakash/creatorpay/brand.md) & `app/globals.css`

---

## 1. Visual Philosophy

CreatorPay looks and feels like a **modern fintech product**, not a speculative crypto casino:
- Crisp surfaces, hairline borders, and generous whitespace.
- Single primary accent (`Teal`) + slate neutrals + clear semantic status colors.
- **Zero pure `#000000`** in UI surfaces, **zero `transition-all`**, and **`font-mono tabular-nums`** on every numeric payment figure and wallet string.

---

## 2. Color & Theme Tokens (`app/globals.css`)

Mapped to standard `shadcn/ui` CSS variables (`--background`, `--foreground`, `--card`, `--muted`, `--primary`, `--secondary`, `--border`, `--ring`, `--destructive`) with automatic `.dark` class switching and `prefers-color-scheme` support.

---

## 3. Typography Scale

| Role | Font | Classes | Usage |
|---|---|---|---|
| Display / Hero | Plus Jakarta Sans | `text-4xl sm:text-5xl font-bold tracking-tight` | Landing hero headline |
| Section Heading | Plus Jakarta Sans | `text-2xl sm:text-3xl font-semibold tracking-tight` | Page section headers |
| Card Title | Plus Jakarta Sans | `text-lg font-semibold` | Cards, panels, modals |
| Body | Plus Jakarta Sans | `text-sm sm:text-base leading-relaxed` | Descriptions, docs, FAQs |
| Money / Signature | JetBrains Mono | `font-mono tabular-nums` | USDC amounts, wallet addresses, tx hashes |

---

## 4. Core Component Inventory

### `components/ui/` (shadcn/ui primitives)
- `button.tsx`: Primary, secondary, outline, ghost, and destructive variants; minimum `40px` height (`h-10` / `min-h-10`) for accessible touch targets; crisp `focus-visible` ring.
- `input.tsx` & `textarea.tsx` & `label.tsx`: Accessible form controls with explicit `<label>` pairing and inline error states.
- `card.tsx`: Hairline-bordered surface containers (`Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`).
- `badge.tsx`: Compact status pills.
- `skeleton.tsx`: Layout-stable shimmer placeholders respecting `prefers-reduced-motion`.

### `components/layout/`
- `site-header.tsx`: Responsive top navigation with mobile menu button (`aria-expanded`, keyboard friendly), theme toggle, and Demo Mode badge.
- `site-footer.tsx`: Clean multi-column footer with product, documentation, and honest MVP disclaimers.
- `demo-banner.tsx`: Persistent indicator whenever `NEXT_PUBLIC_APP_MODE=demo`.
- `theme-provider.tsx` & `theme-toggle.tsx`: Light/dark theme switcher persisted in `localStorage`.

### `components/shared/`
- `wallet-status-badge.tsx`: Disconnected, Connecting, Connected (shortened address), Verified, Unsupported Network, Error states.
- `payment-status-badge.tsx`: `pending`, `submitted`, `confirmed`, `failed`, `rejected` indicators.
- `usdc-amount.tsx`: Consistent `font-mono tabular-nums` USDC formatter (`1_000_000` -> `$1.00 USDC` or `1.00 USDC`) using `BigInt` math—never floats.
- `empty-state.tsx`: Clear icon, concise title, explanation, and single next action.
- `error-state.tsx`: Actionable recovery message + retry button.
- `dashboard-skeleton.tsx`: Card & table loading skeletons.

---

## 5. Accessibility Checklist
- Semantic landmarks (`<header>`, `<nav>`, `<main>`, `<footer>`).
- Real `<button>` and `<a href>` elements everywhere (never clickable `<div>`).
- Visible `focus-visible:ring-2` rings on every interactive control.
- Minimum `40px` touch target height on buttons and nav links.
- Respects `prefers-reduced-motion`.
