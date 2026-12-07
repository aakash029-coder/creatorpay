# Security Policy — CreatorPay

## Supported Versions & Network Scope
- Current MVP codebase targets **Solana Devnet** (`solana:devnet`) and local **Demo Mode**.
- **Mainnet Beta** payments are explicitly disabled (`NEXT_PUBLIC_ENABLE_MAINNET_PAYMENTS=false`) until independent staging audits pass.

## Reporting a Vulnerability
**Please do not open public GitHub issues for security vulnerabilities.**

If you discover a potential vulnerability in authentication, Supabase RLS, payment verification, replay protection, XSS/CSRF, or secret handling:
1. Contact the maintainer privately with:
   - Affected file path or endpoint
   - Steps to reproduce or proof-of-concept
   - Expected vs. actual security boundary behavior
2. Allow reasonable time for triage and a fix before public disclosure.

## Non-Negotiable Security Guarantees
- CreatorPay never requests, stores, or logs wallet private keys or seed phrases.
- Server-side `SUPABASE_SERVICE_ROLE_KEY` and `SOLANA_RPC_URL` must never be exposed in client bundles.
- Only independently RPC-verified transactions matching the official USDC mint may be marked `confirmed`.
