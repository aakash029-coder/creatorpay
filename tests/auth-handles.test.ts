import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { buildCreatorHandlePrefix, ensurePermanentCreatorHandle, generateCreatorHandleCandidate } from "@/lib/auth/handles";

describe("Permanent Creator Handle utilities", () => {
  it("builds lowercase clean handle prefixes with reserved/short fallbacks", () => {
    expect(buildCreatorHandlePrefix("Rahul Sharma")).toBe("rahul");
    expect(buildCreatorHandlePrefix("  Dr. Maya Lin  ")).toBe("drmayalin");
    expect(buildCreatorHandlePrefix("Admin User")).toBe("creator");
    expect(buildCreatorHandlePrefix("A B")).toBe("creator");
    expect(buildCreatorHandlePrefix("SuperLongCreatorStudioNameXYZ")).toBe("superlongcreator");
  });

  it("generates format-compliant random handle candidates", () => {
    const candidate = generateCreatorHandleCandidate("Rahul Sharma");
    expect(candidate).toMatch(/^rahul\d{5}$/);
    const longCandidate = generateCreatorHandleCandidate("Rahul Sharma", 6);
    expect(longCandidate).toMatch(/^rahul\d{6}$/);
  });

  it("returns existing handle fast path without extra RPC call", async () => {
    const maybeSingle = vi.fn().mockResolvedValue({ data: { username: "rahul48291" }, error: null });
    const eq = vi.fn().mockReturnValue({ maybeSingle });
    const select = vi.fn().mockReturnValue({ eq });
    const rpc = vi.fn();
    const mockAdmin = { from: vi.fn().mockReturnValue({ select }), rpc } as unknown as Parameters<
      typeof ensurePermanentCreatorHandle
    >[0];

    const handle = await ensurePermanentCreatorHandle(mockAdmin, "user-uuid-1", "Rahul Sharma");
    expect(handle).toBe("rahul48291");
    expect(rpc).not.toHaveBeenCalled();
  });

  it("falls back to atomic DB RPC when trigger handle row is absent and throws if RPC fails", async () => {
    const maybeSingle = vi.fn().mockResolvedValue({ data: null, error: null });
    const eq = vi.fn().mockReturnValue({ maybeSingle });
    const select = vi.fn().mockReturnValue({ eq });
    const rpc = vi.fn().mockResolvedValue({ data: "Rahul48291", error: null });
    const mockAdmin = { from: vi.fn().mockReturnValue({ select }), rpc } as unknown as Parameters<
      typeof ensurePermanentCreatorHandle
    >[0];

    const assigned = await ensurePermanentCreatorHandle(mockAdmin, "user-uuid-2", "Rahul Sharma");
    expect(assigned).toBe("rahul48291");
    expect(rpc).toHaveBeenCalledWith("assign_permanent_creator_handle", {
      p_user_id: "user-uuid-2",
      p_display_name: "Rahul Sharma",
      p_preferred_handle: null,
    });

    const failingAdmin = {
      from: vi.fn().mockReturnValue({ select }),
      rpc: vi.fn().mockResolvedValue({ data: null, error: { message: "collision" } }),
    } as unknown as Parameters<typeof ensurePermanentCreatorHandle>[0];

    await expect(
      ensurePermanentCreatorHandle(failingAdmin, "user-uuid-3", "Rahul Sharma")
    ).rejects.toThrow(/Could not assign/);
  });
});

describe("Auth route boundary & security behavior", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it("detects duplicate email registration via empty Supabase identities without false inbox notice", async () => {
    process.env.NEXT_PUBLIC_APP_MODE = "production";
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-key";
    process.env.SOLANA_RPC_URL = "https://api.devnet.solana.com";

    vi.doMock("@/lib/supabase/server", () => ({
      createSupabaseServerClient: vi.fn().mockResolvedValue({
        auth: {
          signUp: vi.fn().mockResolvedValue({
            data: { user: { id: "u1", identities: [] }, session: null },
            error: null,
          }),
        },
      }),
      createSupabaseAdminClient: vi.fn(),
    }));

    const { POST } = await import("@/app/api/auth/signup/route");
    const req = new Request("http://localhost:3000/api/auth/signup", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.0.0.51" },
      body: JSON.stringify({
        fullName: "Rahul Sharma",
        email: "existing@example.com",
        password: "Password123",
        confirmPassword: "Password123",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(409);
    const json = await res.json();
    expect(json.ok).toBe(false);
    expect(json.error.code).toBe("EMAIL_ALREADY_REGISTERED");
  });

  it("rolls back created auth user cleanly if permanent handle assignment fails", async () => {
    process.env.NEXT_PUBLIC_APP_MODE = "production";
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-key";
    process.env.SOLANA_RPC_URL = "https://api.devnet.solana.com";

    const deleteUser = vi.fn().mockResolvedValue({ error: null });
    vi.doMock("@/lib/supabase/server", () => ({
      createSupabaseServerClient: vi.fn().mockResolvedValue({
        auth: {
          signUp: vi.fn().mockResolvedValue({
            data: {
              user: { id: "u-rollback", identities: [{ id: "id-1" }], email_confirmed_at: null },
              session: null,
            },
            error: null,
          }),
        },
      }),
      createSupabaseAdminClient: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
            }),
          }),
        }),
        rpc: vi.fn().mockResolvedValue({ data: null, error: { message: "exhausted" } }),
        auth: { admin: { deleteUser } },
      }),
    }));

    const { POST } = await import("@/app/api/auth/signup/route");
    const req = new Request("http://localhost:3000/api/auth/signup", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.0.0.52" },
      body: JSON.stringify({
        fullName: "Rahul Sharma",
        email: "newuser@example.com",
        password: "Password123",
        confirmPassword: "Password123",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(500);
    expect(deleteUser).toHaveBeenCalledWith("u-rollback");
  });

  it("resolves Creator Handle server-side on login without exposing email or leaking enumeration", async () => {
    process.env.NEXT_PUBLIC_APP_MODE = "production";
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-key";
    process.env.SOLANA_RPC_URL = "https://api.devnet.solana.com";

    const signInWithPassword = vi.fn().mockResolvedValue({
      data: { user: { id: "u-rahul", email_confirmed_at: "2026-12-07T00:00:00Z" } },
      error: null,
    });

    vi.doMock("@/lib/supabase/server", () => ({
      createSupabaseServerClient: vi.fn().mockResolvedValue({
        auth: { signInWithPassword, signOut: vi.fn() },
      }),
      createSupabaseAdminClient: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockImplementation((_col: string, val: string) => ({
              maybeSingle: vi.fn().mockResolvedValue(
                val === "rahul48291"
                  ? {
                      data: {
                        username: "rahul48291",
                        users: { email: "secret-rahul@example.com", account_status: "active" },
                      },
                      error: null,
                    }
                  : { data: null, error: null }
              ),
            })),
          }),
        }),
      }),
    }));

    const { POST } = await import("@/app/api/auth/login/route");

    // 1. Unknown handle returns generic 401 without revealing whether handle exists
    const badRes = await POST(
      new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "10.0.0.53" },
        body: JSON.stringify({
          identifier: "@nonexistent99999",
          password: "Password123",
        }),
      })
    );
    expect(badRes.status).toBe(401);
    const badJson = await badRes.json();
    expect(badJson.error.code).toBe("INVALID_CREDENTIALS");
    expect(JSON.stringify(badJson)).not.toContain("secret-rahul@example.com");

    // 2. Valid uppercase @handle resolves case-insensitively and never exposes email
    const goodRes = await POST(
      new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "10.0.0.54" },
        body: JSON.stringify({
          identifier: "@Rahul48291",
          password: "Password123",
        }),
      })
    );
    expect(goodRes.status).toBe(200);
    const goodJson = await goodRes.json();
    expect(goodJson.ok).toBe(true);
    expect(goodJson.data.authenticated).toBe(true);
    expect(signInWithPassword).toHaveBeenCalledWith({
      email: "secret-rahul@example.com",
      password: "Password123",
    });
    expect(JSON.stringify(goodJson)).not.toContain("secret-rahul@example.com");
  });
});
