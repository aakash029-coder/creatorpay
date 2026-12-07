# Embed & Sharing Guide — CreatorPay

**Version:** 1.0 (Week 5, Day 31)

---

## 1. Safe HTML Support Button

Copyable from `/dashboard/sharing`:

```html
<a
  href="https://your-creatorpay-domain.com/creator/your-handle"
  target="_blank"
  rel="noopener noreferrer"
  style="display:inline-flex;align-items:center;gap:8px;padding:10px 18px;border-radius:8px;background:#0d9488;color:#ffffff;font-family:system-ui,sans-serif;font-size:14px;font-weight:600;text-decoration:none;"
>
  Support Maya Lin with USDC
</a>
```

---

## 2. Iframe Embed Widget (`/embed/[username]`)

```html
<iframe
  src="https://your-creatorpay-domain.com/embed/your-handle"
  title="Support Maya Lin on CreatorPay"
  width="380"
  height="260"
  style="border:0;border-radius:12px;overflow:hidden;"
  loading="lazy"
></iframe>
```

### Security Policy
- `/embed/[username]` validates `username` via Zod (`usernameSchema`).
- Exposes **only** public display name, bio, verified public wallet address, and a link opening `/creator/[username]`.
- Sensitive routes (`/dashboard/*`, `/admin/*`, `/creator/*`) enforce `X-Frame-Options: DENY` in [next.config.ts](file:///Users/aakash/creatorpay/next.config.ts) to prevent clickjacking, while `/embed/:path*` uses `Content-Security-Policy: frame-ancestors *`.
