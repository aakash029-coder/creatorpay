## Summary
Describe what changed and why.

## Security & Financial Safety Checklist
- [ ] Read `AGENTS.md`
- [ ] No private keys, seed phrases, or `SUPABASE_SERVICE_ROLE_KEY` exposed to client code
- [ ] Monetary values use integer base units (`bigint`, 6 decimals)
- [ ] Public routes return only allowlisted non-PII fields
- [ ] Ran `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`, and `npm run test:e2e`
