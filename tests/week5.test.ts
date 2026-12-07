// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { generateKeyPairSigner, getAddressFromPublicKey, signBytes } from "@solana/kit";
import { computeCreatorAnalytics, filterPaymentsByRange } from "@/lib/analytics/creator-analytics";
import { buildPaymentEmailPreview } from "@/lib/notifications/email-preview";
import { verifyWalletMessageSignature } from "@/lib/solana/wallet-auth";
import { buildMembershipCancelMessage } from "@/app/api/public/memberships/cancel/route";

describe("Week 5 Analytics, Manual Memberships, Notifications & Admin Security", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("computes decimal-safe analytics excluding pending and failed payments", () => {
    const summary = computeCreatorAnalytics([
      {
        id: "1",
        amountBaseUnits: 10_000_000n,
        paymentType: "tip",
        status: "confirmed",
        supporterWallet: "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM",
        createdAt: "2026-12-04T10:00:00Z",
      },
      {
        id: "2",
        amountBaseUnits: 20_000_000n,
        paymentType: "membership",
        status: "confirmed",
        supporterWallet: "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R",
        createdAt: "2026-12-05T10:00:00Z",
      },
      {
        id: "3",
        amountBaseUnits: 500_000_000n,
        paymentType: "tip",
        status: "pending",
        supporterWallet: "HN7cABqLq46Es1jh92dQQisAq662SmxELLLsHHe4YWrH",
        createdAt: "2026-12-05T12:00:00Z",
      },
      {
        id: "4",
        amountBaseUnits: 100_000_000n,
        paymentType: "tip",
        status: "rejected",
        supporterWallet: "HN7cABqLq46Es1jh92dQQisAq662SmxELLLsHHe4YWrH",
        createdAt: "2026-12-05T13:00:00Z",
      },
    ]);

    expect(summary.totalVerifiedBaseUnits).toBe(30_000_000n);
    expect(summary.totalConfirmedCount).toBe(2);
    expect(summary.uniqueSupporters).toBe(2);
    expect(summary.averageTipBaseUnits).toBe(10_000_000n);
    expect(summary.tipTotalBaseUnits).toBe(10_000_000n);
    expect(summary.membershipTotalBaseUnits).toBe(20_000_000n);
    expect(summary.pendingOrSubmittedCount).toBe(1);
    expect(summary.failedOrRejectedCount).toBe(1);
    expect(summary.dailySeries).toHaveLength(2);
  });

  it("filters analytics records accurately by 7d and 30d date windows", () => {
    const now = Date.parse("2026-12-10T00:00:00Z");
    const items = [
      { id: "recent", createdAt: "2026-12-08T00:00:00Z" },
      { id: "month", createdAt: "2026-11-20T00:00:00Z" },
      { id: "old", createdAt: "2026-09-01T00:00:00Z" },
    ];
    expect(filterPaymentsByRange(items, "7d", now).map((i) => i.id)).toEqual(["recent"]);
    expect(filterPaymentsByRange(items, "30d", now).map((i) => i.id)).toEqual(["recent", "month"]);
    expect(filterPaymentsByRange(items, "all", now)).toHaveLength(3);
  });

  it("verifies signed membership cancellation requests and rejects forged signatures", async () => {
    const signer = await generateKeyPairSigner();
    const wallet = await getAddressFromPublicKey(signer.keyPair.publicKey);
    const msg = buildMembershipCancelMessage({
      supporterMembershipId: "11111111-1111-4111-8111-111111111111",
      supporterWallet: wallet,
      timestampIso: "2026-12-06T00:00:00.000Z",
    });
    const sigBytes = await signBytes(signer.keyPair.privateKey, new TextEncoder().encode(msg));
    const sigBase64 = Buffer.from(sigBytes).toString("base64");

    expect(
      await verifyWalletMessageSignature({
        walletAddress: wallet,
        message: msg,
        signatureBase64: sigBase64,
      })
    ).toBe(true);

    expect(
      await verifyWalletMessageSignature({
        walletAddress: "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU",
        message: msg,
        signatureBase64: sigBase64,
      })
    ).toBe(false);
  });

  it("builds local email notification previews without exposing private creator emails", () => {
    const preview = buildPaymentEmailPreview({
      creatorDisplayName: "Maya Lin",
      creatorUsername: "maya-illustrates",
      amountBaseUnits: 12_500_000n,
      paymentType: "tip",
      supporterWallet: "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM",
      explorerUrl: "https://explorer.solana.com/tx/abc?cluster=devnet",
    });

    expect(preview.subject).toContain("$12.50 USDC");
    expect(preview.deliveryMode).toBe("local_preview");
    expect(preview.recipientLabel).not.toContain("@gmail.com");
  });

  it("denies /api/admin/overview with 403 for non-admin sessions in production mode", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_MODE", "production");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-role");
    vi.stubEnv("SOLANA_RPC_URL", "https://api.devnet.solana.com");

    vi.doMock("@/lib/auth/admin", () => ({
      requireAdminUser: vi.fn().mockResolvedValue(null),
    }));

    const { GET } = await import("@/app/api/admin/overview/route");
    const res = await GET();
    expect(res.status).toBe(403);
  });
});
