# CreatorPay — Screenshot & Visual Evidence Checklist

**Audit Date:** 2026-12-06 (Week 6, Day 41)  
**Asset Directory:** [docs/screenshots/](file:///Users/aakash/creatorpay/docs/screenshots/)

---

## 1. Captured & Visually Inspected Screenshots (Already in Repo)

All 9 PNG files below were captured during Playwright Chromium verification and visually inspected for layout, contrast, alignment, and responsiveness:

| File | Route / View | Viewport & Theme | Status |
|---|---|---|---|
| [week1-home-desktop-light.png](file:///Users/aakash/creatorpay/docs/screenshots/week1-home-desktop-light.png) | `/` Public Landing Page | Desktop · Light Mode | **Captured & Verified** |
| [week1-home-desktop-dark.png](file:///Users/aakash/creatorpay/docs/screenshots/week1-home-desktop-dark.png) | `/` Public Landing Page | Desktop · Dark Mode | **Captured & Verified** |
| [week1-home-mobile-menu.png](file:///Users/aakash/creatorpay/docs/screenshots/week1-home-mobile-menu.png) | `/` Mobile Navigation Drawer | Mobile · Light Mode | **Captured & Verified** |
| [week1-signup-mobile.png](file:///Users/aakash/creatorpay/docs/screenshots/week1-signup-mobile.png) | `/signup` Creator Sign-Up | Mobile · Light Mode | **Captured & Verified** |
| [week2-dashboard-desktop.png](file:///Users/aakash/creatorpay/docs/screenshots/week2-dashboard-desktop.png) | `/dashboard` Overview & Demo Banner | Desktop | **Captured & Verified** |
| [week2-profile-desktop.png](file:///Users/aakash/creatorpay/docs/screenshots/week2-profile-desktop.png) | `/dashboard/profile` Profile Builder | Desktop | **Captured & Verified** |
| [week2-sharing-desktop.png](file:///Users/aakash/creatorpay/docs/screenshots/week2-sharing-desktop.png) | `/dashboard/sharing` Link & QR Tools | Desktop | **Captured & Verified** |
| [week2-public-creator-mobile.png](file:///Users/aakash/creatorpay/docs/screenshots/week2-public-creator-mobile.png) | `/creator/[username]` Supporter Payment Page | Mobile | **Captured & Verified** |
| [week5-analytics-desktop.png](file:///Users/aakash/creatorpay/docs/screenshots/week5-analytics-desktop.png) | `/dashboard/analytics` Charts & Breakdown | Desktop | **Captured & Verified** |

---

## 2. Recommended Additional Screenshots Before Grant Submission

Capture these once **Supabase + Devnet staging** and a **Phantom/Solflare browser wallet extension** are connected:

| Target Shot | Route / Context | Why It Helps Grant Reviewers | Current Status |
|---|---|---|---|
| `receipt-confirmed-devnet.png` | `/receipt/[id]` + Solana Explorer Devnet tab | Proves real on-chain `TransferChecked` confirmation | **Pending live Devnet run** |
| `wallet-nonce-signature.png` | `/dashboard/profile` wallet sign prompt | Proves non-custodial Ed25519 nonce linking | **Pending live wallet extension** |
| `embed-widget-preview.png` | `/embed/[username]` | Demonstrates external README/blog embed card | **Route live; dedicated PNG optional** |
| `admin-console-overview.png` | `/admin` | Shows creator suspension & report moderation tools | **Route live; dedicated PNG optional** |
| `dark-mode-public-creator.png` | `/creator/[username]` in Dark Mode | Highlights supporter checkout parity in dark theme | **Optional polish shot** |
