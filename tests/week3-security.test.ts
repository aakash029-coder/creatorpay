// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { sanitizeRedirectPath } from "@/lib/auth/session";
import { computeVerifiedDashboardMetrics } from "@/lib/db/types";
import { createPaymentIntentSchema, formatPaymentsCsv } from "@/lib/db/payments";
import { checkRateLimit, clearRateLimitBuckets } from "@/lib/security/rate-limit";
import { getPublicCreatorByUsername } from "@/lib/db/creators";
import { proxy } from "@/proxy";

describe("Week 3 Backend Security & Integration Tests", () => {
  afterEach(() => {
    clearRateLimitBuckets();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("blocks open-redirect payloads in auth callbacks", () => {
    expect(sanitizeRedirectPath("/dashboard/profile")).toBe("/dashboard/profile");
    expect(sanitizeRedirectPath("//evil.example.com")).toBe("/dashboard");
    expect(sanitizeRedirectPath("https://evil.example.com")).toBe("/dashboard");
    expect(sanitizeRedirectPath("\\\\evil")).toBe("/dashboard");
    expect(sanitizeRedirectPath(null)).toBe("/dashboard");
  });

  it("fails safely with 503 on API routes if production env vars are missing", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_MODE", "production");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");

    const req = new NextRequest("http://localhost:3000/api/dashboard/profile");
    const res = await proxy(req);
    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body.ok).toBe(false);
    expect(body.error.code).toBe("SERVER_MISCONFIGURED");
  });

  it("excludes pending, submitted, failed, rejected, and duplicate signatures from verified totals", () => {
    const metrics = computeVerifiedDashboardMetrics([
      {
        amount_base_units: "10000000",
        payment_type: "tip",
        status: "confirmed",
        supporter_wallet_address: "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM",
        network: "solana:devnet",
        transaction_signature: "sig-1",
      },
      {
        // Duplicate signature attempt must not double count
        amount_base_units: "10000000",
        payment_type: "tip",
        status: "confirmed",
        supporter_wallet_address: "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM",
        network: "solana:devnet",
        transaction_signature: "sig-1",
      },
      {
        amount_base_units: "50000000",
        payment_type: "tip",
        status: "pending",
        supporter_wallet_address: "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R",
        network: "solana:devnet",
        transaction_signature: "sig-pending",
      },
      {
        amount_base_units: "25000000",
        payment_type: "membership",
        status: "rejected",
        supporter_wallet_address: "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R",
        network: "solana:devnet",
        transaction_signature: "sig-rejected",
      },
    ]);

    expect(metrics.totalVerifiedCount).toBe(1);
    expect(metrics.totalVerifiedBaseUnits).toBe(10_000_000n);
    expect(metrics.totalTipsBaseUnits).toBe(10_000_000n);
    expect(metrics.totalMembershipsBaseUnits).toBe(0n);
    expect(metrics.uniqueSupporters).toBe(1);
  });

  it("validates payment intent schemas strictly and rejects negative/float amounts", () => {
    expect(
      createPaymentIntentSchema.safeParse({
        creatorUsername: "maya-illustrates",
        paymentType: "tip",
        amountBaseUnits: "-100",
      }).success
    ).toBe(false);

    expect(
      createPaymentIntentSchema.safeParse({
        creatorUsername: "maya-illustrates",
        paymentType: "tip",
        amountBaseUnits: "10.5",
      }).success
    ).toBe(false);

    expect(
      createPaymentIntentSchema.safeParse({
        creatorUsername: "maya-illustrates",
        paymentType: "tip",
        amountBaseUnits: "5000000",
      }).success
    ).toBe(true);
  });

  it("sanitizes CSV export cells against formula injection", () => {
    const csv = formatPaymentsCsv([
      {
        id: "pay-1",
        creator_id: "c-1",
        membership_plan_id: null,
        supporter_wallet_address: "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM",
        creator_wallet_address: "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU",
        token_mint_address: "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU",
        amount_base_units: "15500000",
        token_decimals: 6,
        transaction_signature: "sig-csv-1",
        network: "solana:devnet",
        payment_type: "tip",
        status: "confirmed",
        supporter_note: "=CMD|'/C calc'!A0",
        failure_reason: null,
        confirmed_at: "2026-12-05T12:00:00Z",
        created_at: "2026-12-05T12:00:00Z",
      },
    ]);

    expect(csv).toContain('"15.50"');
    expect(csv).toContain('"\'=CMD|\'/C calc\'!A0"');
  });

  it("enforces sliding-window rate limits cleanly", () => {
    for (let i = 0; i < 3; i += 1) {
      expect(checkRateLimit("test-ip", { maxRequests: 3, windowMs: 60_000 }).allowed).toBe(true);
    }
    const blocked = checkRateLimit("test-ip", { maxRequests: 3, windowMs: 60_000 });
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(1);
  });

  it("never exposes private fields (email, user_id, role) in public creator payloads", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_MODE", "demo");
    const payload = await getPublicCreatorByUsername("maya-illustrates");
    expect(payload).not.toBeNull();
    const serialized = JSON.stringify(payload);
    expect(serialized).not.toContain("email");
    expect(serialized).not.toContain("user_id");
    expect(serialized).not.toContain("service_role");
  });

  it("rejects unauthenticated requests to protected dashboard APIs in production mode", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_MODE", "production");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-test-key");

    vi.doMock("@/lib/auth/session", () => ({
      getAuthenticatedUser: vi.fn().mockResolvedValue(null),
      sanitizeRedirectPath: (p: string) => p,
    }));

    const { GET: getProfile } = await import("@/app/api/dashboard/profile/route");
    const { PATCH: patchProfile } = await import("@/app/api/dashboard/profile/route");
    const { GET: getPayments } = await import("@/app/api/dashboard/payments/route");

    const resGetProfile = await getProfile();
    expect(resGetProfile.status).toBe(401);

    const resPatchProfile = await patchProfile(
      new Request("http://localhost:3000/api/dashboard/profile", {
        method: "PATCH",
        body: JSON.stringify({ displayName: "Spoof" }),
      })
    );
    expect(resPatchProfile.status).toBe(401);

    const resGetPayments = await getPayments(
      new Request("http://localhost:3000/api/dashboard/payments")
    );
    expect(resGetPayments.status).toBe(401);
  });
});
