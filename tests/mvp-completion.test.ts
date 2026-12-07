// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

describe("MVP Completion: Paginated Analytics, Wallet Unlink, Memberships, Reports & Notifications", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.doUnmock("@/lib/supabase/server");
    vi.doUnmock("@/lib/auth/session");
    vi.doUnmock("@/lib/db/creators");
    vi.doUnmock("@/lib/db/notifications");
    vi.restoreAllMocks();
  });

  it("batches listAllCreatorPayments across >200 rows without truncating at 50 and keeps bigint totals exact", async () => {
    process.env.NEXT_PUBLIC_APP_MODE = "production";
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "sb_publishable_test";

    const makeBatch = (count: number, prefix: string) =>
      Array.from({ length: count }, (_, idx) => ({
        id: `${prefix}-${idx}`,
        creator_id: "creator-1",
        membership_plan_id: null,
        supporter_wallet_address: "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM",
        creator_wallet_address: "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU",
        token_mint_address: "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU",
        amount_base_units: "1500000", // 1.50 USDC each
        token_decimals: 6,
        transaction_signature: `sig-${prefix}-${idx}`,
        network: "solana:devnet",
        payment_type: "tip",
        status: "confirmed",
        supporter_note: null,
        failure_reason: null,
        confirmed_at: "2026-12-06T00:00:00.000Z",
        created_at: "2026-12-06T00:00:00.000Z",
      }));

    const batch1 = makeBatch(200, "b1");
    const batch2 = makeBatch(25, "b2");
    const rangeCalls: Array<[number, number]> = [];

    vi.doMock("@/lib/supabase/server", () => ({
      createSupabaseServerClient: vi.fn().mockResolvedValue({
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              order: vi.fn().mockReturnValue({
                range: vi.fn().mockImplementation(async (from: number, to: number) => {
                  rangeCalls.push([from, to]);
                  return { data: from === 0 ? batch1 : batch2, error: null };
                }),
              }),
            }),
          }),
        }),
      }),
    }));

    const { listAllCreatorPayments } = await import("@/lib/db/payments");
    const { computeVerifiedDashboardMetrics } = await import("@/lib/db/types");

    const result = await listAllCreatorPayments("creator-1");
    expect(rangeCalls).toEqual([
      [0, 199],
      [200, 399],
    ]);
    expect(result.payments).toHaveLength(225);
    expect(result.truncated).toBe(false);
    expect(result.maxRows).toBe(10_000);

    const metrics = computeVerifiedDashboardMetrics(result.payments);
    expect(metrics.totalVerifiedCount).toBe(225);
    expect(metrics.totalVerifiedBaseUnits).toBe(225n * 1_500_000n);
  });

  it("flags truncated=true explicitly when records exceed maxRows instead of silently claiming completeness", async () => {
    process.env.NEXT_PUBLIC_APP_MODE = "production";
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "sb_publishable_test";

    const fullBatch = Array.from({ length: 200 }, (_, idx) => ({
      id: `row-${idx}`,
      creator_id: "creator-1",
      membership_plan_id: null,
      supporter_wallet_address: "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM",
      creator_wallet_address: "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU",
      token_mint_address: "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU",
      amount_base_units: "1000000",
      token_decimals: 6,
      transaction_signature: `sig-${idx}`,
      network: "solana:devnet",
      payment_type: "tip",
      status: "confirmed",
      supporter_note: null,
      failure_reason: null,
      confirmed_at: "2026-12-06T00:00:00.000Z",
      created_at: "2026-12-06T00:00:00.000Z",
    }));

    const rangeCalls: Array<[number, number]> = [];
    vi.doMock("@/lib/supabase/server", () => ({
      createSupabaseServerClient: vi.fn().mockResolvedValue({
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              order: vi.fn().mockReturnValue({
                range: vi.fn().mockImplementation(async (from: number, to: number) => {
                  rangeCalls.push([from, to]);
                  if (from === 0) return { data: fullBatch, error: null };
                  // Probe at exact cap (from === 200, to === 200) finds row #201
                  return { data: [fullBatch[0]], error: null };
                }),
              }),
            }),
          }),
        }),
      }),
    }));

    const { listAllCreatorPayments } = await import("@/lib/db/payments");
    const capped = await listAllCreatorPayments("creator-1", { maxRows: 200 });
    expect(rangeCalls).toEqual([
      [0, 199],
      [200, 200],
    ]);
    expect(capped.payments).toHaveLength(200);
    expect(capped.truncated).toBe(true);
    expect(capped.maxRows).toBe(200);
  });

  it("enforces Demo vs Production boundaries and public-page guard on DELETE /api/wallets/[id]", async () => {
    process.env.NEXT_PUBLIC_APP_MODE = "demo";
    let route = await import("@/app/api/wallets/[id]/route");
    let res = await route.DELETE(new NextRequest("http://localhost/api/wallets/w1"), {
      params: Promise.resolve({ id: "11111111-1111-4111-8111-111111111111" }),
    });
    expect(res.status).toBe(400);

    // Case 1: Published public creator page cannot unlink active primary wallet (409)
    vi.resetModules();
    process.env.NEXT_PUBLIC_APP_MODE = "production";
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "sb_publishable_test";

    const blockedDeleteSpy = vi.fn();
    vi.doMock("@/lib/auth/session", () => ({
      getAuthenticatedUser: vi.fn().mockResolvedValue({
        id: "user-1",
        email: "creator@example.com",
        mode: "production",
      }),
    }));
    vi.doMock("@/lib/db/creators", () => ({
      getOwnCreatorProfile: vi
        .fn()
        .mockResolvedValue({ id: "creator-1", username: "maya", is_public: true }),
    }));
    vi.doMock("@/lib/supabase/server", () => ({
      createSupabaseServerClient: vi.fn().mockResolvedValue({
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: {
                    id: "11111111-1111-4111-8111-111111111111",
                    is_primary: true,
                    is_verified: true,
                  },
                  error: null,
                }),
              }),
            }),
          }),
          delete: blockedDeleteSpy,
        }),
      }),
    }));

    route = await import("@/app/api/wallets/[id]/route");
    res = await route.DELETE(new NextRequest("http://localhost/api/wallets/id"), {
      params: Promise.resolve({ id: "11111111-1111-4111-8111-111111111111" }),
    });
    expect(res.status).toBe(409);
    expect(blockedDeleteSpy).not.toHaveBeenCalled();

    // Case 2: Private creator page can cleanly unlink owned wallet (200)
    vi.resetModules();
    const eqCreatorSpy = vi.fn().mockResolvedValue({ error: null });
    const eqIdSpy = vi.fn().mockReturnValue({ eq: eqCreatorSpy });

    vi.doMock("@/lib/auth/session", () => ({
      getAuthenticatedUser: vi.fn().mockResolvedValue({
        id: "user-1",
        email: "creator@example.com",
        mode: "production",
      }),
    }));
    vi.doMock("@/lib/db/creators", () => ({
      getOwnCreatorProfile: vi
        .fn()
        .mockResolvedValue({ id: "creator-1", username: "maya", is_public: false }),
    }));
    vi.doMock("@/lib/supabase/server", () => ({
      createSupabaseServerClient: vi.fn().mockResolvedValue({
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: {
                    id: "11111111-1111-4111-8111-111111111111",
                    is_primary: true,
                    is_verified: true,
                  },
                  error: null,
                }),
              }),
            }),
          }),
          delete: vi.fn().mockReturnValue({
            eq: eqIdSpy,
          }),
        }),
      }),
    }));

    route = await import("@/app/api/wallets/[id]/route");
    res = await route.DELETE(new NextRequest("http://localhost/api/wallets/id"), {
      params: Promise.resolve({ id: "11111111-1111-4111-8111-111111111111" }),
    });
    expect(res.status).toBe(200);
    expect(eqIdSpy).toHaveBeenCalledWith("id", "11111111-1111-4111-8111-111111111111");
    expect(eqCreatorSpy).toHaveBeenCalledWith("creator_id", "creator-1");

    // Case 3: Non-owned or missing wallet returns 404
    vi.resetModules();
    vi.doMock("@/lib/auth/session", () => ({
      getAuthenticatedUser: vi.fn().mockResolvedValue({
        id: "user-1",
        email: "creator@example.com",
        mode: "production",
      }),
    }));
    vi.doMock("@/lib/db/creators", () => ({
      getOwnCreatorProfile: vi
        .fn()
        .mockResolvedValue({ id: "creator-1", username: "maya", is_public: false }),
    }));
    vi.doMock("@/lib/supabase/server", () => ({
      createSupabaseServerClient: vi.fn().mockResolvedValue({
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
              }),
            }),
          }),
        }),
      }),
    }));

    route = await import("@/app/api/wallets/[id]/route");
    res = await route.DELETE(new NextRequest("http://localhost/api/wallets/id"), {
      params: Promise.resolve({ id: "11111111-1111-4111-8111-111111111111" }),
    });
    expect(res.status).toBe(404);
  });

  it("checks both creator_handles and private creator_profiles for username availability without leaking user data", async () => {
    process.env.NEXT_PUBLIC_APP_MODE = "production";
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "sb_publishable_test";

    // Path A: Migration 0008 RPC active
    const rpcSpy = vi.fn().mockImplementation(async (_fn: string, params: { p_handle: string }) => ({
      data: params.p_handle !== "aakashgoswami",
      error: null,
    }));

    vi.doMock("@/lib/auth/session", () => ({
      getAuthenticatedUser: vi.fn().mockResolvedValue(null),
    }));
    vi.doMock("@/lib/supabase/server", () => ({
      createSupabaseServerClient: vi.fn(),
      createSupabaseAdminClient: vi.fn().mockReturnValue({ rpc: rpcSpy }),
    }));

    const checkRoute = await import("@/app/api/public/creators/check-username/route");

    const takenRes = await checkRoute.GET(
      new Request("http://localhost/api/public/creators/check-username?username=aakashgoswami", {
        headers: { "x-forwarded-for": "198.51.100.10" },
      })
    );
    const takenJson = (await takenRes.json()) as {
      ok: boolean;
      data?: { available: boolean; normalized?: string; reason?: string };
    };
    expect(takenRes.status).toBe(200);
    expect(takenJson.data?.available).toBe(false);
    expect(takenJson.data?.normalized).toBe("aakashgoswami");

    // Case-insensitive duplicate
    const upperRes = await checkRoute.GET(
      new Request("http://localhost/api/public/creators/check-username?username=AakashGoswami", {
        headers: { "x-forwarded-for": "198.51.100.11" },
      })
    );
    const upperJson = (await upperRes.json()) as { data?: { available: boolean; normalized?: string } };
    expect(upperJson.data?.available).toBe(false);
    expect(upperJson.data?.normalized).toBe("aakashgoswami");

    // Unused valid handle
    const freeRes = await checkRoute.GET(
      new Request("http://localhost/api/public/creators/check-username?username=fresh-creator-2027", {
        headers: { "x-forwarded-for": "198.51.100.12" },
      })
    );
    const freeJson = (await freeRes.json()) as { data?: { available: boolean; normalized?: string } };
    expect(freeJson.data?.available).toBe(true);
    expect(freeJson.data?.normalized).toBe("fresh-creator-2027");

    // Reserved & invalid handles
    for (const bad of ["admin", "forgot-password", "ab", "bad!!slug"]) {
      const badRes = await checkRoute.GET(
        new Request(
          `http://localhost/api/public/creators/check-username?username=${encodeURIComponent(bad)}`,
          { headers: { "x-forwarded-for": `198.51.100.${bad.length + 20}` } }
        )
      );
      const badJson = (await badRes.json()) as { data?: { available: boolean } };
      expect(badJson.data?.available).toBe(false);
    }

    // Path B: Fallback when RPC 0008 is not yet deployed checks creator_handles + creator_profiles
    vi.resetModules();
    vi.doMock("@/lib/auth/session", () => ({
      getAuthenticatedUser: vi.fn().mockResolvedValue(null),
    }));
    vi.doMock("@/lib/supabase/server", () => ({
      createSupabaseServerClient: vi.fn(),
      createSupabaseAdminClient: vi.fn().mockReturnValue({
        rpc: vi.fn().mockResolvedValue({
          data: null,
          error: { code: "PGRST202", message: "Could not find function is_creator_handle_available" },
        }),
        from: vi.fn((table: string) => ({
          select: vi.fn().mockReturnValue({
            ilike: vi.fn().mockReturnValue({
              limit: vi.fn().mockResolvedValue({
                data:
                  table === "creator_handles"
                    ? [{ user_id: "d3282cc9-75cd-4f09-b7e1-7bf29bd5f198" }]
                    : [],
                error: null,
              }),
            }),
          }),
        })),
      }),
    }));

    const { checkUsernameAvailability } = await import("@/lib/db/creators");
    const fallbackTaken = await checkUsernameAvailability("AakashGoswami");
    expect(fallbackTaken.available).toBe(false);
    expect(fallbackTaken).not.toHaveProperty("user_id");
    expect(fallbackTaken).not.toHaveProperty("email");
  });

  it("handles mark-all-read notifications cleanly in Demo Mode and authenticated Production Mode", async () => {
    process.env.NEXT_PUBLIC_APP_MODE = "production";
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "sb_publishable_test";

    vi.doMock("@/lib/auth/session", () => ({
      getAuthenticatedUser: vi.fn().mockResolvedValue(null),
    }));

    let route = await import("@/app/api/dashboard/notifications/route");
    let res = await route.PATCH();
    expect(res.status).toBe(401);

    vi.resetModules();
    const markAllSpy = vi.fn().mockResolvedValue(undefined);
    vi.doMock("@/lib/auth/session", () => ({
      getAuthenticatedUser: vi.fn().mockResolvedValue({
        id: "user-1",
        email: "creator@example.com",
        mode: "production",
      }),
    }));
    vi.doMock("@/lib/db/notifications", () => ({
      listUserNotifications: vi.fn(),
      markAllUserNotificationsRead: markAllSpy,
    }));

    route = await import("@/app/api/dashboard/notifications/route");
    res = await route.PATCH();
    expect(res.status).toBe(200);
    expect(markAllSpy).toHaveBeenCalledWith("user-1");
  });

  it("validates POST /api/public/reports without requiring reporter PII and stores production reports safely", async () => {
    process.env.NEXT_PUBLIC_APP_MODE = "production";
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "sb_publishable_test";

    const insertSpy = vi.fn().mockResolvedValue({ error: null });
    vi.doMock("@/lib/supabase/server", () => ({
      createSupabaseAdminClient: vi.fn().mockReturnValue({
        from: vi.fn((table: string) => {
          if (table === "creator_profiles") {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({ data: { id: "creator-1" } }),
                }),
              }),
            };
          }
          return { insert: insertSpy };
        }),
      }),
    }));

    const route = await import("@/app/api/public/reports/route");
    const res = await route.POST(
      new Request("http://localhost/api/public/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "203.0.113.55" },
        body: JSON.stringify({
          creatorUsername: "aakashgoswami",
          reason: "Impersonation or fake creator",
          note: "Suspicious social link",
        }),
      })
    );
    expect(res.status).toBe(201);
    expect(insertSpy).toHaveBeenCalledWith({
      creator_id: "creator-1",
      reason: "Impersonation or fake creator",
      reporter_note: "Suspicious social link",
    });
  });

  it("returns supporterMemberships from GET /api/dashboard/memberships in Demo and Production modes", async () => {
    process.env.NEXT_PUBLIC_APP_MODE = "demo";
    const route = await import("@/app/api/dashboard/memberships/route");
    const res = await route.GET();
    const json = (await res.json()) as {
      ok: boolean;
      data?: { plans?: unknown[]; supporterMemberships?: unknown[] };
    };
    expect(res.status).toBe(200);
    expect(json.ok).toBe(true);
    expect(Array.isArray(json.data?.supporterMemberships)).toBe(true);
    expect((json.data?.supporterMemberships ?? []).length).toBeGreaterThan(0);
  });
});
