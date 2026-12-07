// @vitest-environment node
import { describe, expect, it } from "vitest";
import { getPublicEnv, getServerEnv, isDemoMode } from "@/lib/config/env";

describe("Environment configuration validation", () => {
  it("allows demo mode without Supabase credentials", () => {
    const pub = getPublicEnv({
      NEXT_PUBLIC_APP_MODE: "demo",
      NEXT_PUBLIC_APP_URL: "http://localhost:3000",
      NEXT_PUBLIC_SOLANA_NETWORK: "solana:devnet",
      NEXT_PUBLIC_SOLANA_RPC_URL: "https://api.devnet.solana.com",
      NEXT_PUBLIC_SUPABASE_URL: "",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "",
    });
    expect(pub.NEXT_PUBLIC_APP_MODE).toBe("demo");
    expect(isDemoMode(pub)).toBe(true);
  });

  it("fails loudly in production mode when Supabase or server secrets are missing", () => {
    expect(() =>
      getPublicEnv({
        NEXT_PUBLIC_APP_MODE: "production",
        NEXT_PUBLIC_SUPABASE_URL: "",
        NEXT_PUBLIC_SUPABASE_ANON_KEY: "",
      })
    ).toThrow(/Production mode requires/);

    expect(() =>
      getServerEnv({
        NEXT_PUBLIC_APP_MODE: "production",
        NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
        NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key",
        SUPABASE_SERVICE_ROLE_KEY: "",
        SOLANA_RPC_URL: "https://api.devnet.solana.com",
      })
    ).toThrow(/SUPABASE_SERVICE_ROLE_KEY/);
  });

  it("allows valid production server configuration", () => {
    const srv = getServerEnv({
      NEXT_PUBLIC_APP_MODE: "production",
      NEXT_PUBLIC_APP_URL: "https://creatorpay.app",
      NEXT_PUBLIC_SOLANA_NETWORK: "solana:devnet",
      NEXT_PUBLIC_SOLANA_RPC_URL: "https://api.devnet.solana.com",
      NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key",
      SUPABASE_SERVICE_ROLE_KEY: "service-role-key",
      SOLANA_RPC_URL: "https://api.devnet.solana.com",
    });
    expect(srv.NEXT_PUBLIC_APP_MODE).toBe("production");
  });
});
