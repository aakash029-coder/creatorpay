# Solana Integration Guide — CreatorPay

**Version:** 1.0 (Week 4)  
**SDK Stack:** `@solana/kit` · `@solana/react` · `@solana/kit-plugin-wallet` · `@solana/kit-plugin-rpc` · `@solana-program/token` · `@wallet-standard/app`

---

## 1. Network & USDC Configuration ([lib/solana/config.ts](file:///Users/aakash/creatorpay/lib/solana/config.ts))

- **Devnet Official USDC Mint:** `4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU` (`decimals = 6`)
- **Mainnet Official USDC Mint:** `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v` (`decimals = 6`)
- **Mainnet Guard:** `isNetworkPaymentsEnabled("solana:mainnet")` remains `false` until the Week 6 Mainnet Readiness Audit passes and `NEXT_PUBLIC_ENABLE_MAINNET_PAYMENTS=true` is explicitly configured.

---

## 2. Browser Client & Wallet Standard Provider

- [lib/solana/client.ts](file:///Users/aakash/creatorpay/lib/solana/client.ts) builds the browser client via:
  ```ts
  createClient()
    .use(walletSigner({ chain: cfg.network, autoConnect: true }))
    .use(solanaRpc({ rpcUrl: cfg.rpcUrl }));
  ```
- [components/wallet/solana-provider.tsx](file:///Users/aakash/creatorpay/components/wallet/solana-provider.tsx) publishes the client via `<ClientProvider>`.
- [components/wallet/wallet-connector.tsx](file:///Users/aakash/creatorpay/components/wallet/wallet-connector.tsx) discovers Wallet Standard extensions (Phantom, Solflare, Backpack, etc.) and handles missing extensions, rejected connections, disconnects, unsupported chains, and full address inspection.

---

## 3. Signed-Nonce Creator Wallet Ownership Verification

Connecting a wallet in the browser is **never** treated as proof of ownership:
1. Creator clicks **Verify & Link Wallet** -> `POST /api/wallets/nonce` stores a random 24-byte hex challenge in `wallet_verification_nonces` (5-minute TTL).
2. Creator signs the structured UTF-8 challenge via Wallet Standard `signMessage` (no transaction or fee required).
3. `POST /api/wallets/verify` verifies the Ed25519 signature via `@solana/kit`'s `getPublicKeyFromAddress` + `verifySignature`, atomically marks `consumed_at`, and promotes the wallet to verified primary payout address.

---

## 4. Non-Custodial `TransferChecked` Payment Creation & Independent Verification

1. Supporter clicks Pay on `/creator/[username]` -> `POST /api/payments/intent` resolves the creator's server-verified wallet and validates amount bounds/plan price on the server.
2. [lib/solana/usdc.ts](file:///Users/aakash/creatorpay/lib/solana/usdc.ts) calls `getTransferToATAInstructionPlanAsync` (`@solana-program/token`), which idempotently prepares the creator's USDC ATA and constructs SPL Token `TransferChecked` (`decimals = 6`, official mint).
3. `useSendTransaction` submits the supporter-approved transaction to Solana and receives `txSignature`.
4. `POST /api/payments/verify` fetches the transaction independently from `SOLANA_RPC_URL`, runs [verifyUsdcTransactionSnapshot](file:///Users/aakash/creatorpay/lib/solana/verify-transaction.ts), and calls Postgres `finalize_payment_verification` atomically—blocking fake USDC mints, wrong recipients, wrong amounts, failed transactions, and duplicate signature replays.
