# Architecture Diagrams — CreatorPay

**Version:** 1.0 (Week 1, Day 2)

---

## 1. End-to-End System Context

```mermaid
flowchart TB
  subgraph Client["Browser (Creator & Supporter)"]
    UI["Next.js React UI (Tailwind + shadcn/ui)"]
    Wallet["Wallet Standard Extension (Phantom / Solflare / Backpack)"]
  end

  subgraph Server["Next.js App Router Server (Vercel)"]
    MW["Auth & Security Middleware"]
    RSC["Server Components & Public Pages"]
    API["API Route Handlers (Zod + Rate Limit)"]
    Verifier["Independent Solana Tx Verifier"]
  end

  subgraph Data["Supabase Platform"]
    Auth["Supabase Auth"]
    PG["Supabase PostgreSQL + RLS"]
  end

  subgraph Chain["Solana Network (Devnet -> Mainnet)"]
    RPC["Solana JSON-RPC Node"]
    Token["SPL Token Program (TransferChecked)"]
    CW["Creator Own Wallet (USDC ATA)"]
  end

  UI <-->|Wallet Standard Sign / Send| Wallet
  UI -->|HTTPS + Session Cookies| MW --> RSC
  UI -->|HTTPS JSON| API
  RSC -->|SSR Auth| Auth
  RSC -->|RLS Queries| PG
  API -->|Verify Session / Admin Role| Auth
  API -->|Read/Write + Atomic RPC| PG
  API --> Verifier
  Verifier -->|getTransaction| RPC
  Wallet -->|Signed TransferChecked| Token
  Token -->|Direct USDC Settlement| CW
  RPC -.->|Reads On-Chain State| Token
```

---

## 2. Creator Wallet Linking (Signed Nonce Flow)

```mermaid
sequenceDiagram
  autonumber
  actor Creator
  participant UI as Creator Dashboard
  participant API as Next.js API
  participant DB as Supabase PostgreSQL
  participant Wallet as Solana Wallet

  Creator->>UI: Click "Connect & Link Wallet"
  UI->>Wallet: Connect via Wallet Standard
  Wallet-->>UI: Returns publicKey (unverified)
  UI->>API: POST /api/wallets/nonce { walletAddress }
  API->>DB: Store single-use nonce (5m TTL)
  API-->>UI: { nonce, messageToSign }
  UI->>Wallet: signMessage(messageToSign)
  Wallet-->>UI: Ed25519 signature bytes
  UI->>API: POST /api/wallets/verify { walletAddress, nonce, signature }
  API->>API: Verify Ed25519 signature & nonce expiry
  API->>DB: Mark nonce used + upsert verified wallet
  API-->>UI: { verified: true, walletAddress }
```

---

## 3. Non-Custodial USDC Tip / Membership Payment Flow

```mermaid
sequenceDiagram
  autonumber
  actor Supporter
  participant Page as /creator/[username]
  participant API as Next.js Backend
  participant DB as Supabase PostgreSQL
  participant Wallet as Supporter Wallet
  participant Solana as Solana Network

  Supporter->>Page: Select USDC amount & click Support
  Page->>API: POST /api/payments/intent { username, amountBaseUnits, paymentType, planId? }
  API->>DB: Load creator verified wallet & min/max/plan rules
  API->>DB: Insert payments (status='pending') + payment_events
  API-->>Page: { intentId, creatorWallet, usdcMint, amountBaseUnits }

  Page->>Wallet: Request TransferChecked(usdcMint, decimals=6, amount, creatorATA)
  Supporter->>Wallet: Reviews recipient & amount -> Approves
  Wallet->>Solana: Broadcast signed transaction
  Solana-->>Wallet: Transaction signature
  Wallet-->>Page: signature

  Page->>API: POST /api/payments/verify { intentId, signature }
  API->>DB: Transition pending -> submitted + log payment_event
  API->>Solana: getTransaction(signature)
  Solana-->>API: Confirmed tx metadata & token balances
  API->>API: Validate err=null, network, USDC mint, decimals=6, creator ATA, amount
  API->>DB: Atomic confirm: status='confirmed', unique (network, signature)
  API->>DB: Insert notification for creator
  API-->>Page: { status: 'confirmed', explorerUrl }
```

---

## 4. Payment State Machine

```mermaid
stateDiagram-v2
  [*] --> pending: POST /api/payments/intent
  pending --> submitted: Client submits signature
  pending --> failed: Supporter cancels / timeout
  submitted --> confirmed: Server RPC checks pass + unique sig
  submitted --> rejected: Wrong mint / wrong recipient / amount mismatch / replay
  submitted --> failed: On-chain err != null or tx dropped
  confirmed --> [*]: Immutable terminal state
  rejected --> [*]: Immutable terminal state
  failed --> [*]: Terminal state (new intent required to retry)
```
