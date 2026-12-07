# Administrator Permissions & Security Model — CreatorPay

**Version:** 1.0 (Week 5, Day 32)  
**Routes:** `/admin`, `/api/admin/overview`, `/api/admin/creators/[id]/status`

---

## 1. Server-Side Authorization

1. Every admin page and API route calls [requireAdminUser](file:///Users/aakash/creatorpay/lib/auth/admin.ts) on the server.
2. Production access requires:
   - Valid authenticated Supabase SSR session (`auth.getUser()`).
   - `public.users.role = 'admin'` and `public.users.account_status = 'active'`.
   - If `ADMIN_ALLOWED_EMAILS` is configured, the user's email must also match the allowlist.
3. Database RLS prevents any user from self-promoting `users.role` to `'admin'`.

---

## 2. Allowed & Prohibited Admin Capabilities

| Allowed (Audited in `admin_audit_logs`) | Explicitly Prohibited |
|---|---|
| View aggregate user, profile, and verified payment counts | Viewing or accessing creator/supporter wallet private keys |
| View recent verification failures and system health | Modifying `payments.amount_base_units`, `transaction_signature`, or forcing `status = 'confirmed'` |
| Review abuse reports | Exposing `SUPABASE_SERVICE_ROLE_KEY` or server env secrets in responses |
| Suspend or restore a creator account (`active` / `suspended`) | Bypassing `admin_audit_logs` on moderation actions |
