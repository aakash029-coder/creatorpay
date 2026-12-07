# Performance Report — CreatorPay

**Audit Date:** 2026-12-06 (Week 5, Day 35)

---

## 1. Build & Route Profile (`next build`)

- **Compiler:** Next.js `16.5.0` (Turbopack)
- **Total Routes Compiled:** `39` static & dynamic App Router routes + `proxy.ts`
- **Compile & Typecheck Time:** Compiled in `2.4s`; TypeScript check `5.1s`; Static page generation `927ms` (all observed in latest build run).
- **Static vs. Dynamic Split:** Marketing pages (`/`, `/features`, `/how-it-works`, `/pricing`, `/about`, `/faq`) and dashboard shells prerender statically (`○`), while dynamic routes (`/creator/[username]`, `/embed/[username]`, `/receipt/[id]`, `/api/*`) render dynamically (`ƒ`).

---

## 2. Runtime & Test Timings Observed

- **Vitest Unit & Integration Suite:** `8` files, `47` tests completed in `3.30s`.
- **Playwright Chrome E2E Suite (2 workers):** `21` tests across Desktop (`1280×800`), Tablet (`768×1024`), and Mobile (`375×812`) completed in `22.2s` with `0` console errors and `0` layout overflow.

---

## 3. Performance Optimization Notes

- **Zero Heavy Charting Bundle:** Built accessible SVG/CSS analytics bars in React (`EarningsChart` & `analytics/page.tsx`) with zero extra charting dependencies.
- **Font Loading:** `Plus Jakarta Sans` and `JetBrains Mono` loaded via `next/font/google` with `display: "swap"`.
- **Database Indexing:** Composite indexes on `payments(creator_id, status, created_at DESC)`, `supporter_memberships(creator_id, status)`, and partial unique index on `payments(network, transaction_signature)` prevent full-table scans on dashboard and verification queries.
