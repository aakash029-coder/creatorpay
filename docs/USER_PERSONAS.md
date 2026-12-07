# User Personas — CreatorPay

**Version:** 1.0 (Week 1, Day 1)  
**Note:** These personas are **design hypotheses** representing target initial customer segments—not fabricated user interview transcripts. They will be validated once the Devnet MVP is testable with real creators.

---

## 1. Ideal Initial Customer Profile (Beachhead Hypothesis)

CreatorPay's strongest initial fit is **crypto-native or globally distributed creators whose audiences already hold (or are willing to hold) USDC on Solana**, especially creators underserved by PayPal/Stripe fees or payout friction.

---

## 2. Primary Creator Personas

### Persona A: Aarav — Open-Source Developer & Technical Educator
- **Profile (Hypothesis):** Builds free developer tools, tutorials, and starter kits from India for a global audience.
- **Pain Points:**
  - International Stripe/PayPal fees and FX conversion take a heavy bite out of \$5–\$10 sponsorships.
  - Doesn't want to maintain a custom donation backend or deal with smart contract audits.
- **CreatorPay Fit:**
  - Links his Phantom/Solflare wallet in 2 minutes, drops `creatorpay.app/creator/aarav` in GitHub READMEs and YouTube descriptions, and receives instant USDC tips with CSV export for his records.

### Persona B: Maya — Digital Illustrator & Indie Comic Artist
- **Profile (Hypothesis):** Shares artwork on X/Twitter and Instagram with fans across North America, Europe, and Southeast Asia.
- **Pain Points:**
  - Wants a visual, mobile-friendly page with her bio, social links, and supporter tiers without paying monthly SaaS fees before she has steady income.
- **CreatorPay Fit:**
  - Customizes her `/creator/maya` page with preset tip amounts (\$3, \$10, \$25 USDC), a downloadable QR code for livestreams, and an optional \$10/mo manual supporter tier.

### Persona C: Liam — Solana / Web3 Newsletter & Video Creator
- **Profile (Hypothesis):** Publishes weekly ecosystem breakdowns and tutorials for an audience that already uses Solana wallets.
- **Pain Points:**
  - Sharing a raw base58 wallet address in a bio looks untrustworthy and gives no analytics, thank-you experience, or supporter message context.
- **CreatorPay Fit:**
  - Replaces raw wallet strings with a branded payment page, preset tip buttons, and an independently verified dashboard showing unique supporters and tip vs. membership breakdown.

---

## 3. Primary Supporter Persona

### Persona D: Chloe — Global Community Supporter
- **Profile (Hypothesis):** Follows indie developers and digital artists; already keeps a small USDC balance in Phantom or Solflare on desktop or mobile.
- **Pain Points:**
  - Dislikes surprise auto-renewing subscriptions she forgets to cancel.
  - Wants assurance her money actually reaches the right creator wallet rather than a spoofed address.
- **CreatorPay Fit:**
  - Opens the creator's link, sees the creator's verified public wallet and exact USDC amount, approves one clean `TransferChecked` transaction, and immediately sees her confirmed receipt + Solana Explorer link. If she joins a membership tier, she explicitly chooses when to renew next month.

---

## 4. Persona Prioritization for MVP

| Priority | Segment | Reason |
|---|---|---|
| **P0** | Web3-native developers, educators, & content creators | Audience already has Solana wallets + USDC; fastest path to real Devnet/Mainnet feedback. |
| **P1** | International freelancers & digital artists | High pain from cross-border card/FX fees; strong fit once onboarding guidance is clear. |
| **Deferred** | Mainstream creators whose fans only pay via credit card/UPI | Requires fiat-to-USDC on-ramps, which are explicitly out of scope for the 6-week MVP. |
