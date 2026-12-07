# Local Development & Beginner Troubleshooting — CreatorPay

---

## 1. Two Modes Explained Simply

- **Demo Mode (`NEXT_PUBLIC_APP_MODE=demo`):** Runs 100% locally on your laptop using sample data saved in your browser (`localStorage`). No Supabase account or real cryptocurrency is needed.
- **Production Mode (`NEXT_PUBLIC_APP_MODE=production`):** Connects to your real Supabase database + authentication and real Solana Devnet RPC. Missing credentials cause the server to fail safely instead of faking data.

---

## 2. Common Troubleshooting

### Port 3000 is already in use
Start Next.js on another port:
```bash
npm run dev -- -p 3001
```

### Playwright tests say Chrome is not found
Verify `/Applications/Google Chrome.app` is installed, or run:
```bash
npx playwright install chromium
```

### Production mode returns `503 SERVER_MISCONFIGURED`
Check `.env.local` and verify `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `SOLANA_RPC_URL` are all set, and that you ran `supabase/migrations/0001`–`0005`.
