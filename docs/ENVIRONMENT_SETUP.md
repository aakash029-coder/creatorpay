# Environment Setup Guide — CreatorPay

**Version:** 1.0 (Week 6, Day 36)

| Variable | Scope | Required in Demo | Required in Production | Notes |
|---|---|---|---|---|
| `NEXT_PUBLIC_APP_MODE` | Public | Yes (`demo`) | Yes (`production`) | Strictly separates Demo fixtures from Supabase |
| `NEXT_PUBLIC_APP_URL` | Public | Yes | Yes | Canonical URL for redirects & sharing |
| `NEXT_PUBLIC_SOLANA_NETWORK` | Public | Yes (`solana:devnet`) | Yes | Must match official USDC mint |
| `NEXT_PUBLIC_SOLANA_RPC_URL` | Public | Yes | Yes | Browser RPC for wallet transactions |
| `SOLANA_RPC_URL` | **Server-Only** | Optional | **Yes** | Independent server-side verification RPC |
| `NEXT_PUBLIC_ENABLE_MAINNET_PAYMENTS` | Public | No (`false`) | `false` until audit | Safety gate locking Mainnet transfers |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | No | **Yes** | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | No | **Yes** | Supabase public anon key (protected by RLS) |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server-Only** | No | **Yes** | Never expose to browser or `NEXT_PUBLIC_*` |
| `ADMIN_ALLOWED_EMAILS` | **Server-Only** | No | Recommended | Extra email allowlist on top of `users.role` |
