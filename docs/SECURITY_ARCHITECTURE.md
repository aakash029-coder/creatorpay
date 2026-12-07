# Security Architecture — CreatorPay

**Version:** 1.0 (Week 1, Day 2)  
**Threat Model Focus:** Non-custodial USDC Creator Payments, Auth/RLS Boundaries, and Financial Integrity

---

## 1. Security Tenets

1. **Zero Custody:** CreatorPay never holds, generates, requests, or logs user private keys or seed phrases.
2. **Untrusted Client:** Every browser payload (`userId`, `creatorId`, `destinationWallet`, `amount`, `tokenMint`, `paymentStatus`, `signature`) is treated as untrusted input until validated server-side.
3. **Defense in Depth:** Zod schema validation + Server auth checks + PostgreSQL Row Level Security (RLS) + Solana on-chain transaction verification + atomic database constraints.

---

## 2. STRIDE-Aligned Threat Matrix & Controls

| Threat | Attack Scenario | CreatorPay Control |
|---|---|---|
| **Spoofing (Wallet)** | Attacker connects someone else's public key in the browser and claims it as their creator payout wallet. | Wallet linking requires signing a single-use, 5-minute server nonce (`POST /api/wallets/verify`). Signature is verified via Ed25519 against the claimed public key and nonce is invalidated immediately. |
| **Spoofing (Fake USDC)** | Attacker creates an SPL token named `"USDC"` on Devnet/Mainnet and sends 100 worthless tokens to the creator. | Backend hardcodes the official USDC mint address per network (`4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU` on Devnet; `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v` on Mainnet) and rejects any transfer with a different mint or decimals != 6. |
| **Tampering (Recipient Swap)** | Malicious client modifies the recipient wallet address in browser state to steal funds or spoof a payment to another creator. | `POST /api/payments/intent` looks up the creator's verified wallet exclusively from the database. Server verification checks the on-chain destination ATA owner matches that exact stored `destination_wallet`. |
| **Tampering (Payment Status)** | Supporter calls an API or Supabase directly to set `payments.status = 'confirmed'` without paying. | RLS denies browser `INSERT`/`UPDATE` on `payments` confirmation columns. Only the server verifier (using server-only service role after RPC confirmation) can set `confirmed`. |
| **Repudiation / Replay** | Attacker submits the same valid `transaction_signature` multiple times across intents to double-credit a creator's dashboard or renew a membership twice. | Database enforces `UNIQUE (network, transaction_signature)` on `payments`. Verification locks/checks atomically inside a PostgreSQL transaction/function before crediting. |
| **Information Disclosure** | Public `/creator/[username]` endpoint leaks creator's email, Supabase `user_id`, private settings, or admin logs. | Dedicated public query selects only an explicit allowlist of public columns. `SUPABASE_SERVICE_ROLE_KEY` is never prefixed with `NEXT_PUBLIC_` and never imported in client modules. |
| **Denial of Service** | Spamming `/api/payments/intent`, `/api/payments/verify`, or `/api/wallets/nonce`. | Rate limiting per IP and user; strict payload size limits; short-lived nonces. |
| **Elevation of Privilege** | Creator calls `/api/admin/*` or edits another creator's `creator_profiles` row. | RLS restricts mutations to `auth.uid() = user_id`. Admin endpoints verify server-side `users.role === 'admin'` on every request and write immutable audit logs. |

---

## 3. Authentication & Session Boundaries

- **Authentication Provider:** Supabase Auth using SSR cookie-based sessions (`@supabase/ssr`).
- **Password Handling:** Managed exclusively by Supabase Auth (never hashed or stored manually in app tables).
- **Protected Routes:** Next.js middleware verifies session state for `/dashboard/*` and `/admin/*`; API routes additionally call `supabase.auth.getUser()` server-side rather than trusting client headers or stale cookies.
- **Email Verification & Password Reset:** Uses validated redirect URLs matching `NEXT_PUBLIC_APP_URL` to prevent open-redirect phishing.

---

## 4. Secrets & Environment Hygiene

| Variable | Exposure | Purpose |
|---|---|---|
| `NEXT_PUBLIC_APP_MODE` | Public | `'demo' \| 'production'` |
| `NEXT_PUBLIC_APP_URL` | Public | Canonical origin for redirects, share links, and embed origin checks |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Supabase anon key (safe only because RLS is enforced on all tables) |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server-Only** | Used strictly by server-side payment verification and admin audit paths |
| `NEXT_PUBLIC_SOLANA_NETWORK` | Public | `'solana:devnet' \| 'solana:mainnet'` |
| `SOLANA_RPC_URL` | **Server-Only** | Authenticated/dedicated RPC endpoint for independent server-side verification |
| `NEXT_PUBLIC_SOLANA_RPC_URL` | Public | Browser RPC endpoint for wallet transaction prep / blockhash |

---

## 5. Content Security & Web Hardening (Week 6 Production Target)
- CSP headers restricting script origins, frame ancestors (`frame-ancestors` configured specifically for `/embed/[username]` while blocking clickjacking on `/dashboard` and `/creator/*`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and strict URL protocol validation (`https:` / `http:` in local dev only) on user-supplied profile links.
