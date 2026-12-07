# Database Security & RLS Architecture — CreatorPay

**Version:** 1.0 (Week 1, Day 3)

---

## 1. Row Level Security (RLS) Summary

RLS is **enabled on all 11 tables** in `0002_rls_policies.sql`.

| Table | `anon` (Public Browser) | `authenticated` (Creator) | `service_role` (Trusted Server) |
|---|---|---|---|
| `users` | No access | `SELECT` & safe `UPDATE` own row only (cannot self-promote `role`) | Full server access |
| `creator_profiles` | `SELECT` only where `is_public = true` and owner `account_status = 'active'` (contains no email/PII) | Full `SELECT`/`INSERT`/`UPDATE` on own row | Full server access |
| `wallets` | `SELECT` only verified primary wallet of public creators | `SELECT` & `DELETE` own wallets (cannot self-mark `is_verified = true`) | Full server access after Ed25519 nonce check |
| `wallet_verification_nonces` | No access | No direct access | Full server access |
| `payment_pages` | `SELECT` for public creators | `SELECT`/`INSERT`/`UPDATE` own page | Full server access |
| `tip_options` | `SELECT` active options for public creators | Full CRUD on own page options | Full server access |
| `membership_plans` | `SELECT` active plans for public creators | Full CRUD on own plans | Full server access |
| `payments` | **No direct client access** (receipts served via filtered public API) | `SELECT` own creator's payments only (**zero `INSERT`/`UPDATE`/`DELETE`**) | Full server access + `finalize_payment_verification()` |
| `payment_events` | No access | `SELECT` own payment events only (immutable) | Full server access |
| `notifications` | No access | `SELECT` & `UPDATE` (`is_read`) own notifications only | Full server access |
| `user_settings` | No access | `SELECT`/`INSERT`/`UPDATE` own settings only | Full server access |

---

## 2. Critical Security Controls Reviewed

1. **Privilege Escalation Prevention (`users`):** The `users_update_own` policy checks `role = (SELECT role FROM public.users WHERE id = auth.uid())`, preventing a creator from escalating themselves to `'admin'`.
2. **Payment Integrity (`payments` & `finalize_payment_verification`):**
   - Browser clients have **no** `INSERT` or `UPDATE` permissions on `payments`.
   - `finalize_payment_verification` uses `SELECT ... FOR UPDATE` row locking to prevent race conditions and enforces `status` state-machine transitions (`confirmed`, `failed`, `rejected` are terminal).
   - Public `EXECUTE` privileges on `finalize_payment_verification` are explicitly revoked from `PUBLIC`, `anon`, and `authenticated`.
3. **Zero PII Leakage on Public Profiles:** `email` and `user_settings` are stored separately from `creator_profiles`, ensuring public queries cannot expose creator emails even if someone queries `creator_profiles` directly via Supabase client.
4. **Wallet Verification Lock:** Creators cannot mark their own `wallets` row `is_verified = true` directly via RLS; only the backend verifier sets `is_verified = true` after verifying the signed nonce.

---

## 3. Scalability Notes
- Composite indexes on `payments(creator_id, status, created_at DESC)` keep dashboard totals and paginated history fast.
- Partial index `uq_payments_network_signature` keeps replay detection O(log n) while ignoring `pending` rows without a signature yet.
- Partial index `idx_creator_profiles_public` accelerates public `/creator/[username]` lookups.
