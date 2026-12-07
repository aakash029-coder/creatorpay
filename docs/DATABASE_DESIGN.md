# Database Design — CreatorPay

**Version:** 1.0 (Week 1, Day 3)  
**Database:** PostgreSQL (Supabase)  
**Migrations:**
- [0001_initial_schema.sql](file:///Users/aakash/creatorpay/supabase/migrations/0001_initial_schema.sql)
- [0002_rls_policies.sql](file:///Users/aakash/creatorpay/supabase/migrations/0002_rls_policies.sql)
- [0003_payment_verification_rpc.sql](file:///Users/aakash/creatorpay/supabase/migrations/0003_payment_verification_rpc.sql)

---

## 1. Entity-Relationship Diagram

```mermaid
erDiagram
  users ||--o| creator_profiles : owns
  users ||--o| user_settings : configures
  users ||--o{ notifications : receives
  users ||--o{ wallet_verification_nonces : requests
  creator_profiles ||--o{ wallets : links
  creator_profiles ||--o| payment_pages : customizes
  payment_pages ||--o{ tip_options : defines
  creator_profiles ||--o{ membership_plans : offers
  creator_profiles ||--o{ payments : receives
  membership_plans ||--o{ payments : references
  payments ||--o{ payment_events : logs
  payments ||--o{ notifications : triggers
```

---

## 2. Design Principles

1. **UUID Primary Keys:** Every table uses `uuid` primary keys (`gen_random_uuid()`, or `auth.users(id)` for `users`).
2. **UTC Timestamps:** All `created_at`, `updated_at`, `verified_at`, `confirmed_at`, and `expires_at` columns use `timestamptz DEFAULT now()`.
3. **Decimal-Safe Money (`bigint` Base Units):** USDC has 6 decimals (`1.00 USDC = 1_000_000` base units). Storing `amount_base_units` as `bigint` prevents IEEE-754 rounding drift in totals, averages, and verification checks.
4. **Duplicate Transaction Protection:** Partial unique index `uq_payments_network_signature` on `(network, transaction_signature) WHERE transaction_signature IS NOT NULL` guarantees an on-chain transaction signature can never be credited twice.
5. **Immutable Audit Trail:** Every payment status change is recorded in `payment_events` inside the same atomic database function (`finalize_payment_verification`).

---

## 3. Table Catalog

| # | Table | Purpose | Key Constraints & Indexes |
|---|---|---|---|
| 1 | `users` | Mirrors `auth.users` with `email`, `role` (`creator`\|`admin`), and `account_status` | `PK(id -> auth.users)`, `UNIQUE(email)` |
| 2 | `creator_profiles` | Public creator identity (`username` slug, display name, bio, category, social URLs, `is_public`) | `UNIQUE(user_id)`, `UNIQUE(username)`, lowercase slug regex check, partial index on `is_public` |
| 3 | `wallets` | Linked Solana public addresses (`wallet_address`, `network`, `is_verified`, `is_primary`) | Base58 regex check, unique `(creator_id, wallet_address, network)`, partial unique primary wallet per network |
| 3b | `wallet_verification_nonces` | Single-use 5-minute nonces for signed wallet ownership proof | `UNIQUE(nonce)`, index `(user_id, expires_at)` |
| 4 | `payment_pages` | Creator tip limits (`min`, `max`, `default` base units), support message, public history toggle | `UNIQUE(creator_id)`, `min > 0`, `max >= min`, `default` within `[min, max]` |
| 5 | `tip_options` | Preset tip amounts for a payment page | `amount_base_units > 0`, `UNIQUE(payment_page_id, amount_base_units)` |
| 6 | `membership_plans` | Manual monthly supporter tiers (name, description, `monthly_amount_base_units`, `benefits` JSON array) | `monthly_amount_base_units > 0`, JSON array check |
| 7 | `payments` | Payment intents & verified USDC transfers (`creator_wallet_address`, `token_mint_address`, `amount_base_units`, `token_decimals=6`, `transaction_signature`, `network`, `payment_type`, `status`) | `ON DELETE RESTRICT` on `creator_id`, `UNIQUE(network, transaction_signature)`, check requiring `transaction_signature` and `confirmed_at` when `confirmed` |
| 8 | `payment_events` | Audit log of payment status transitions | `FK(payment_id)`, index `(payment_id, created_at)` |
| 9 | `notifications` | Creator in-app notifications (`type`, `title`, `message`, `is_read`) | Index `(user_id, is_read, created_at DESC)` |
| 10 | `user_settings` | Private user preferences (`email_notifications_enabled`, `public_history_default`, `theme_preference`) | `UNIQUE(user_id)`, theme check |

*(Planned Week 5 migration: `supporter_memberships` for tracking manual monthly renewal dates and `admin_audit_logs` for admin actions.)*
