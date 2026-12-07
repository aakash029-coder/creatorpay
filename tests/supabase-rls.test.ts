// @vitest-environment node
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("Simplified Migration 0007 & Table-Specific RLS Guarantees", () => {
  const migrationSql = fs.readFileSync(
    path.join(process.cwd(), "supabase/migrations/0007_permanent_creator_handles.sql"),
    "utf8"
  );
  const executableSql = migrationSql
    .replace(/--.*$/gm, "")
    .replace(/\/\*[\s\S]*?\*\//g, "");

  it("drops public.is_admin() safely without DROP SCHEMA CASCADE and enforces SET search_path = ''", () => {
    expect(executableSql).not.toMatch(/DROP\s+SCHEMA/i);
    expect(executableSql).not.toMatch(/\bCASCADE\b/i);
    expect(executableSql).not.toMatch(/USING\s*\([^;]*is_admin\(\)/i);
    expect(executableSql).not.toMatch(/WITH CHECK\s*\([^;]*is_admin\(\)/i);
    expect(executableSql).toContain("DROP FUNCTION IF EXISTS public.is_admin();");
    expect(executableSql).toContain("SET search_path = ''");
    expect(executableSql).not.toContain("SET search_path = public");
  });

  it("enforces self-contained anon public reads and immutable permanent handles", () => {
    expect(migrationSql).toContain("ADD COLUMN IF NOT EXISTS is_suspended boolean NOT NULL DEFAULT false");
    expect(migrationSql).toContain("CREATE POLICY \"creator_profiles_select_public\"");
    expect(migrationSql).toContain("TO anon, authenticated");
    expect(migrationSql).toContain("USING (is_public = true AND is_suspended = false)");
    expect(migrationSql).toContain("ON DELETE SET NULL");
    expect(migrationSql).toContain("BEFORE UPDATE OR DELETE ON public.creator_handles");
    expect(migrationSql).toContain("BEFORE UPDATE ON public.creator_profiles");
  });

  it("pins existing production account d3282cc9-75cd-4f09-b7e1-7bf29bd5f198 to @aakashgoswami", () => {
    expect(migrationSql).toContain("d3282cc9-75cd-4f09-b7e1-7bf29bd5f198");
    expect(migrationSql).toContain("'aakashgoswami'");
    expect(migrationSql).toContain("Expected existing user to receive @aakashgoswami");
  });

  it("secures every SECURITY DEFINER function with explicit search_path and REVOKE ALL FROM PUBLIC/anon/authenticated", () => {
    expect(migrationSql).toContain(
      "REVOKE ALL ON FUNCTION public.assign_permanent_creator_handle(uuid, text, text) FROM PUBLIC, anon, authenticated;"
    );
    expect(migrationSql).toContain(
      "REVOKE ALL ON FUNCTION public.handle_new_auth_user() FROM PUBLIC, anon, authenticated;"
    );
    expect(migrationSql).toContain(
      "REVOKE ALL ON FUNCTION public.sync_creator_profile_suspension() FROM PUBLIC, anon, authenticated;"
    );
  });

  it("secures forward migration 0008 is_creator_handle_available with SET search_path = '' and service_role-only grant", () => {
    const migration0008Sql = fs.readFileSync(
      path.join(process.cwd(), "supabase/migrations/0008_handle_availability_and_security.sql"),
      "utf8"
    );
    expect(migration0008Sql).toContain("SET search_path = ''");
    expect(migration0008Sql).not.toContain("SET search_path = public");
    expect(migration0008Sql).toContain("FROM public.creator_handles ch");
    expect(migration0008Sql).toContain("FROM public.creator_profiles cp");
    expect(migration0008Sql).toContain(
      "REVOKE ALL ON FUNCTION public.is_creator_handle_available(text, uuid) FROM PUBLIC, anon, authenticated;"
    );
    expect(migration0008Sql).toContain(
      "GRANT EXECUTE ON FUNCTION public.is_creator_handle_available(text, uuid) TO service_role;"
    );
  });
});

describe("Simplified Client Boundaries (anon / authenticated / unverified rejection)", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it("rejects unconfirmed email users cleanly inside getAuthenticatedUser()", async () => {
    process.env.NEXT_PUBLIC_APP_MODE = "production";
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "sb_publishable_test";

    vi.doMock("@/lib/supabase/server", () => ({
      createSupabaseServerClient: vi.fn().mockResolvedValue({
        auth: {
          getUser: vi.fn().mockResolvedValue({
            data: {
              user: {
                id: "unconfirmed-uuid",
                email: "pending@example.com",
                email_confirmed_at: null,
              },
            },
            error: null,
          }),
        },
      }),
    }));

    const { getAuthenticatedUser } = await import("@/lib/auth/session");
    const user = await getAuthenticatedUser();
    expect(user).toBeNull();
  });

  it("loads public creator profile via anon/SSR RLS client without calling service_role when recent payments are hidden", async () => {
    process.env.NEXT_PUBLIC_APP_MODE = "production";
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "sb_publishable_test";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "sb_secret_test";

    const adminClientSpy = vi.fn();

    const makeQueryChain = (table: string) => ({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockImplementation(() => {
          if (table === "creator_profiles") {
            return {
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: {
                    id: "cp-1",
                    username: "aakashgoswami",
                    display_name: "Raghav Malhotra",
                    bio: "Creator bio",
                    category: "Creator",
                    avatar_url: null,
                    cover_url: null,
                    website_url: null,
                    instagram_url: null,
                    youtube_url: null,
                    x_url: null,
                    is_public: true,
                  },
                  error: null,
                }),
              }),
            };
          }
          if (table === "wallets") {
            return {
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  eq: vi.fn().mockReturnValue({
                    maybeSingle: vi.fn().mockResolvedValue({
                      data: { wallet_address: "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU" },
                    }),
                  }),
                }),
              }),
            };
          }
          if (table === "payment_pages") {
            return {
              maybeSingle: vi.fn().mockResolvedValue({
                data: {
                  id: "pp-1",
                  tips_enabled: true,
                  min_amount_base_units: "1000000",
                  max_amount_base_units: "100000000",
                  default_amount_base_units: "5000000",
                  support_message: "Thanks!",
                  show_recent_transactions: false,
                },
              }),
            };
          }
          if (table === "tip_options" || table === "membership_plans") {
            return {
              eq: vi.fn().mockReturnValue({
                order: vi.fn().mockResolvedValue({ data: [] }),
              }),
            };
          }
          return { maybeSingle: vi.fn().mockResolvedValue({ data: null }) };
        }),
      }),
    });

    vi.doMock("@/lib/supabase/server", () => ({
      createSupabaseServerClient: vi.fn().mockResolvedValue({
        from: vi.fn((table: string) => makeQueryChain(table)),
      }),
      createSupabaseAdminClient: adminClientSpy,
    }));

    const { getPublicCreatorByUsername } = await import("@/lib/db/creators");
    const creator = await getPublicCreatorByUsername("@AakashGoswami");

    expect(creator?.username).toBe("aakashgoswami");
    expect(creator?.displayName).toBe("Raghav Malhotra");
    expect(adminClientSpy).not.toHaveBeenCalled();
  });

  it("updates authenticated creator profile without ever modifying username or invoking service_role", async () => {
    process.env.NEXT_PUBLIC_APP_MODE = "production";
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "sb_publishable_test";

    const adminClientSpy = vi.fn();
    let capturedUpdatePayload: Record<string, unknown> | null = null;

    const existingProfile = {
      id: "cp-1",
      user_id: "d3282cc9-75cd-4f09-b7e1-7bf29bd5f198",
      username: "aakashgoswami",
      display_name: "Raghav Malhotra",
      bio: "",
      category: "Creator",
      avatar_url: null,
      cover_url: null,
      website_url: null,
      instagram_url: null,
      youtube_url: null,
      x_url: null,
      is_public: false,
      created_at: "2026-12-07T00:00:00Z",
      updated_at: "2026-12-07T00:00:00Z",
    };

    vi.doMock("@/lib/supabase/server", () => ({
      createSupabaseServerClient: vi.fn().mockResolvedValue({
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({ data: existingProfile, error: null }),
            }),
          }),
          update: vi.fn((values: Record<string, unknown>) => {
            capturedUpdatePayload = values;
            return {
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  select: vi.fn().mockReturnValue({
                    single: vi.fn().mockResolvedValue({
                      data: { ...existingProfile, ...values },
                      error: null,
                    }),
                  }),
                }),
              }),
            };
          }),
        }),
      }),
      createSupabaseAdminClient: adminClientSpy,
    }));

    const { upsertOwnCreatorProfile } = await import("@/lib/db/creators");
    const updated = await upsertOwnCreatorProfile("d3282cc9-75cd-4f09-b7e1-7bf29bd5f198", {
      displayName: "Raghav Studio",
      username: "attempted-override",
      bio: "Updated bio",
      avatarUrl: "",
      isPublic: true,
    });

    expect(updated.username).toBe("aakashgoswami");
    expect(capturedUpdatePayload).not.toHaveProperty("username");
    expect(adminClientSpy).not.toHaveBeenCalled();
  });
});
