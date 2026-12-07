# CreatorPay — Demo Video & Live Walkthrough Script

**Target Duration:** 3:30 – 4:15 (Standard Product Demo) · Includes **90-Second Grant Pitch Cut**  
**Honesty Rule:** Always state clearly during the demo whether a step is running in **Local Demo Mode** (sample browser data) or **Live Solana Devnet** (real Supabase + Devnet wallet extension). Never present Demo Mode transfers as real on-chain transactions.

---

## 1. Pre-Recording Checklist

- [ ] Close unrelated browser tabs, bookmarks bar, and OS notifications.
- [ ] Set browser zoom to `100%` and viewport to `1440×900` (desktop) + prepare a `390×844` mobile view or device emulator tab.
- [ ] Verify mode banner intentionally:
  - If recording **Local Demo Mode:** Ensure `NEXT_PUBLIC_APP_MODE=demo` is clearly introduced in narration ("Running locally in Demo Mode so anyone can explore without keys...").
  - If recording **Live Devnet Mode:** Ensure a funded Devnet wallet (SOL for gas + Devnet USDC) and real Supabase project are connected, and have **Solana Explorer (`?cluster=devnet`)** open in a second tab.
- [ ] Run `npm run dev` cleanly before recording and visit every route once so Next.js dev compilation doesn't stall mid-take.

---

## 2. Full Product Demo Script (3:45)

### Scene 1 — Hook & Problem (0:00 – 0:35)
- **Screen:** Start on `/` ([week1-home-desktop-light.png](file:///Users/aakash/creatorpay/docs/screenshots/week1-home-desktop-light.png)). Toggle dark mode briefly to show responsive theme polish, then scroll to comparison / how-it-works section.
- **Narration:**
  > "Independent creators around the world lose 8% to 15% of small tips to platform cuts, fixed 30-cent card fees, and cross-border FX markups—or can't use Stripe or PayPal at all. CreatorPay fixes this in one link: direct, non-custodial USDC payments on Solana straight into the creator's own wallet, with zero platform fee."

### Scene 2 — Creator Setup & Dashboard (0:35 – 1:35)
- **Screen:** Navigate to `/dashboard`, then `/dashboard/profile`, `/dashboard/tips`, `/dashboard/memberships`, and `/dashboard/sharing`.
- **Narration:**
  > "As a creator, onboarding takes two minutes. I claim a unique `@username`, connect my own Solana wallet by signing a one-time verification nonce—never touching private keys—set preset USDC tip amounts, and optionally add monthly supporter membership tiers with transparent manual renewal."
  > "Once saved, CreatorPay generates my shareable link, a downloadable QR code, and safe iframe or button embed snippets for GitHub READMEs or personal sites."

### Scene 3 — Mobile-First Supporter Checkout (1:35 – 2:35)
- **Screen:** Switch to `/creator/maya` (or your test creator username) in a mobile-width view (`390px`) alongside desktop view. Click a preset USDC amount (e.g., `$10 USDC`) or membership tier and click the pay CTA.
- **Narration:**
  > "This is what a supporter sees on mobile. They pick a preset tip or custom amount, connect any Wallet Standard wallet, and review the exact recipient address and USDC amount before approving."
  - *If in Demo Mode:*  
    > "Right now I'm running in CreatorPay's local Demo Mode—clearly labeled by this banner—so you can test the entire checkout UX and receipt preview locally without needing cloud keys."
  - *If in Live Devnet:*  
    > "In live Devnet mode, CreatorPay constructs a standard SPL Token `TransferChecked` instruction using the official USDC mint. After I approve in Phantom, the backend fetches the transaction directly from Solana RPC—verifying the exact official USDC mint, 6 decimals, creator destination ATA, amount, and signature uniqueness—before marking it confirmed."

### Scene 4 — Receipts, Analytics & Security Safeguards (2:35 – 3:30)
- **Screen:** Show `/receipt/[id]`, `/dashboard/analytics`, and `/embed/[username]`. Toggle `7d` / `30d` / `All time`, point out "Export CSV", and highlight the gross-receipts disclaimer.
- **Narration:**
  > "Every confirmed payment creates an independently verifiable receipt page and updates decimal-safe creator analytics stored in 6-decimal integer base units. No floating-point rounding bugs, no custodian holding your money, and fake tokens named 'USDC' are rejected at the verification layer because only Circle's official mint passes."

### Scene 5 — Closing & Roadmap (3:30 – 3:45)
- **Screen:** Return to `/` or GitHub README preview.
- **Narration:**
  > "CreatorPay is open source, built on Next.js App Router, Supabase RLS, and `@solana/kit`, with Mainnet gated until Devnet staging and live wallet checks complete. Your audience. Your money. One link."

---

## 3. 90-Second Grant Reviewer Cut

1. **0:00–0:15 (`/`)** — Problem (Web2 fee stack + Stripe gatekeeping) & 1-sentence CreatorPay solution.
2. **0:15–0:35 (`/dashboard/profile` + `/dashboard/sharing`)** — Non-custodial wallet linking, tip/membership setup, share link/QR.
3. **0:35–1:05 (`/creator/[username]` mobile + Wallet checkout)** — Explicit `TransferChecked` USDC approval + independent server RPC mint/recipient/amount verification.
4. **1:05–1:30 (`/dashboard/analytics` + architecture wrap-up)** — Integer base-unit ledger, 15-scenario security test suite, open-source MIT commitment, and immediate Devnet staging milestone.
