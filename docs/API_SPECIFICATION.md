# API Specification — CreatorPay

**Version:** 1.0 (Week 1, Day 2)  
**Base URL:** `/api`  
**Format:** JSON (`application/json`) validated with Zod on every route.

---

## 1. Conventions

### Response Envelope
- **Success:** `{ "ok": true, "data": { ... } }`
- **Error:** `{ "ok": false, "error": { "code": "STRING_CODE", "message": "User-safe explanation", "details"?: [...] } }`

### Auth Levels
- **Public:** No session required. Strict output allowlist (never returns emails, tokens, or internal IDs not needed by the flow).
- **Authenticated (`Auth`):** Requires valid Supabase session cookie (`auth.getUser()` verified server-side).
- **Admin (`Admin`):** Requires valid Supabase session **and** server-side `users.role === 'admin'` verification.

### Rate Limiting
- Write, nonce, auth-adjacent, and payment verification endpoints apply IP/user rate limits (`429 Too Many Requests` with `Retry-After` header).

---

## 2. Endpoint Reference

### 2.1 Health & Environment
| Method | Path | Auth | Purpose |
|---|---|---|---|
| `GET` | `/api/health` | Public | Returns `{ status: "ok", mode: "demo" \| "production", network: "solana:devnet" \| "solana:mainnet" }`. Never exposes secrets or DB URLs. |

### 2.2 Creator Profile & Public Page
| Method | Path | Auth | Request / Query | Response & Notes |
|---|---|---|---|---|
| `GET` | `/api/public/creators/[username]` | Public | `username` slug | Returns public creator profile, verified primary wallet, `payment_page` settings, active `tip_options`, active `membership_plans`, and recent confirmed public receipts (if creator enabled public history). Returns `404` if missing or `is_public = false`. |
| `GET` | `/api/public/creators/check-username` | Public | `?username=...` | Validates slug format + reserved words + availability `{ available: boolean, reason?: string }`. Rate-limited. |
| `GET` | `/api/dashboard/profile` | Auth | — | Returns the authenticated creator's full profile, wallets, and settings. |
| `PATCH` | `/api/dashboard/profile` | Auth | `{ displayName, bio, category, avatarUrl?, coverUrl?, websiteUrl?, instagramUrl?, youtubeUrl?, xUrl?, isPublic }` | Updates creator profile owned by `auth.uid()`. Permanent Creator Handle (`username`) is immutable after signup. |

### 2.3 Tip & Membership Configuration
| Method | Path | Auth | Request / Query | Response & Notes |
|---|---|---|---|---|
| `GET` | `/api/dashboard/payment-page` | Auth | — | Returns creator's `payment_pages` and `tip_options`. |
| `PUT` | `/api/dashboard/payment-page` | Auth | `{ tipsEnabled, minAmountBaseUnits, maxAmountBaseUnits, defaultAmountBaseUnits, supportMessage, showRecentTransactions, presetAmountsBaseUnits[] }` | Validates positive integer base units (`min <= default <= max`) and saves configuration atomically. |
| `GET` | `/api/dashboard/memberships` | Auth | — | Lists creator's membership plans and manual supporter membership statuses. |
| `POST` | `/api/dashboard/memberships` | Auth | `{ name, description, monthlyAmountBaseUnits, benefits[], imageUrl?, isActive }` | Creates a new manual monthly membership tier. |
| `PATCH` | `/api/dashboard/memberships/[id]` | Auth | Partial tier fields | Updates tier owned by authenticated creator. |

### 2.4 Wallet Connection & Nonce Verification
| Method | Path | Auth | Request | Response & Notes |
|---|---|---|---|---|
| `POST` | `/api/wallets/nonce` | Auth | `{ walletAddress }` | Validates Solana base58 public key; issues 5-minute single-use nonce and structured sign-in message. |
| `POST` | `/api/wallets/verify` | Auth | `{ walletAddress, nonce, signature }` | Verifies Ed25519 signature, marks nonce consumed, activates verified wallet in `wallets`, and sets primary payout wallet. |
| `DELETE` | `/api/wallets/[id]` | Auth | — | Unlinks a wallet owned by `auth.uid()` (`404` if not owned/found; rejects with `409` if unlinking the active primary payout wallet while `is_public = true`). |

### 2.5 Payments & Independent Verification
| Method | Path | Auth | Request / Query | Response & Notes |
|---|---|---|---|---|
| `POST` | `/api/payments/intent` | Public | `{ creatorUsername, paymentType: "tip" \| "membership", amountBaseUnits, membershipPlanId?, supporterWallet?, note? }` | Server looks up creator's verified wallet & validates amount against min/max or plan price. Creates `payments` row with `status = 'pending'`. Returns `{ intentId, destinationWallet, usdcMint, decimals: 6, amountBaseUnits, network }`. |
| `POST` | `/api/payments/verify` | Public | `{ intentId, transactionSignature, supporterWallet }` | Validates signature format, transitions `pending` -> `submitted`, fetches tx from Solana RPC, verifies mint/decimals/destination/amount/status/uniqueness, and atomically confirms or rejects. |
| `GET` | `/api/payments/[id]/receipt` | Public | `id` (UUID) | Returns non-sensitive receipt summary (`status`, `amountBaseUnits`, `network`, `transactionSignature`, `confirmedAt`, creator username) for supporter confirmation screens. |
| `GET` | `/api/dashboard/payments` | Auth | `?status=&type=&from=&to=&page=1&limit=20&all=false` | Paginated payment history (or batched up to `10,000` rows when `all=true`, returning `truncated` + `maxRows`). |
| `GET` | `/api/dashboard/payments/export` | Auth | `?from=&to=` | Downloads CSV of verified (`confirmed`) payments up to `10,000` rows per request (`X-CreatorPay-Row-Limit`, `X-CreatorPay-Truncated`). |

### 2.6 Memberships (Supporter Tracking — Week 5)
| Method | Path | Auth | Request / Query | Response & Notes |
|---|---|---|---|---|
| `GET` | `/api/public/memberships/status` | Public | `?creatorUsername=&supporterWallet=` | Returns active/due/cancelled manual membership state for that supporter wallet & creator (non-sensitive fields only). |
| `POST` | `/api/public/memberships/cancel` | Public | `{ supporterMembershipId, supporterWallet, signature, nonce }` | Requires signed wallet message from `supporterWallet` to cancel future manual renewal reminders. |

### 2.7 Notifications & Moderation
| Method | Path | Auth | Request / Query | Response & Notes |
|---|---|---|---|---|
| `GET` | `/api/dashboard/notifications` | Auth | `?unreadOnly=false&page=1` | Lists creator's notifications + unread count. |
| `PATCH` | `/api/dashboard/notifications` | Auth | — | Marks all unread notifications as read for `auth.uid()`. |
| `PATCH` | `/api/dashboard/notifications/[id]` | Auth | `{ isRead: true }` | Marks a specific notification read/unread (owned by `auth.uid()`). |
| `POST` | `/api/public/reports` | Public | `{ creatorUsername, reason, note? }` | Submits a PII-free confidential abuse report for moderation review. Rate-limited. |

### 2.8 Admin Tools (Week 5)
| Method | Path | Auth | Request / Query | Response & Notes |
|---|---|---|---|---|
| `GET` | `/api/admin/overview` | Admin | — | Platform counts, verified USDC volume, recent open abuse reports, recent verification failures, and audit summaries. |
| `PATCH` | `/api/admin/creators/[id]/status` | Admin | `{ accountStatus: "active" \| "suspended", reason }` | Suspends/restores a creator page, syncs `is_suspended`, and records an entry in `admin_audit_logs`. Cannot alter payment records. |
