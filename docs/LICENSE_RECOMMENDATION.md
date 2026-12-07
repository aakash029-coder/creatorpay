# Open-Source License Recommendation — CreatorPay

**Note:** This document is a technical ecosystem recommendation, not formal legal advice.

---

## Recommended License: **MIT License** (or **Apache-2.0**)

| Option | Pros for CreatorPay | Considerations |
|---|---|---|
| **MIT License (Recommended)** | Ultra-simple, permissive, widely adopted across Next.js, Solana (`@solana/kit`), and Superteam/Solana Foundation open-source grants. Minimizes friction for creators, contributors, and auditors. | No explicit patent grant clause (unlike Apache-2.0). |
| **Apache-2.0** | Includes an explicit patent grant and matches `@solana-program/token`. Great for infrastructure libraries. | Slightly longer `NOTICE`/header requirements. |

**Recommendation:** Adopt **MIT** for CreatorPay's main application repository so any independent creator or Web3 builder can inspect, self-host, fork, and contribute with zero licensing friction. *(Add the `LICENSE` file once you finalize your preferred copyright holder name before publishing on GitHub.)*
