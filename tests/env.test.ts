// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  getPublicEnv,
  getSafeSupabaseDiagnostics,
  getServerEnv,
  isDemoMode,
} from "@/lib/config/env";

function makeUnsignedJwt(payload: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${header}.${body}.signature`;
}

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

  it("detects wrong role, publishable-in-server-slot, and mismatched project refs safely without exposing secrets", () => {
    const anonJwt = makeUnsignedJwt({ role: "anon", ref: "projalpha" });
    const serviceJwt = makeUnsignedJwt({ role: "service_role", ref: "projalpha" });
    const otherProjJwt = makeUnsignedJwt({ role: "service_role", ref: "projbeta" });

    const validDiag = getSafeSupabaseDiagnostics({
      NEXT_PUBLIC_SUPABASE_URL: "https://projalpha.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "sb_publishable_demo_public_token",
      SUPABASE_SERVICE_ROLE_KEY: serviceJwt,
      NEXT_PUBLIC_APP_URL: "https://creatorpay-kappa.vercel.app",
    });
    expect(validDiag.publicKeyConfigured).toBe(true);
    expect(validDiag.publicKeyFormat).toBe("publishable");
    expect(validDiag.serverKeyFormat).toBe("service_role_jwt");
    expect(validDiag.serverKeyValid).toBe(true);
    expect(validDiag.projectRefMatchesUrl).toBe(true);
    expect(validDiag.appUrlIsLocalhost).toBe(false);
    expect(JSON.stringify(validDiag)).not.toContain(serviceJwt);

    const wrongRole = getSafeSupabaseDiagnostics({
      NEXT_PUBLIC_SUPABASE_URL: "https://projalpha.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "sb_publishable_demo_public_token",
      SUPABASE_SERVICE_ROLE_KEY: anonJwt,
      NEXT_PUBLIC_APP_URL: "http://localhost:3000",
    });
    expect(wrongRole.serverKeyFormat).toBe("wrong_role_jwt");
    expect(wrongRole.serverKeyValid).toBe(false);
    expect(wrongRole.appUrlIsLocalhost).toBe(true);

    const mismatch = getSafeSupabaseDiagnostics({
      NEXT_PUBLIC_SUPABASE_URL: "https://projalpha.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "sb_publishable_demo_public_token",
      SUPABASE_SERVICE_ROLE_KEY: otherProjJwt,
    });
    expect(mismatch.projectRefMatchesUrl).toBe(false);
    expect(mismatch.serverKeyValid).toBe(false);

    const secretFmt = getSafeSupabaseDiagnostics({
      NEXT_PUBLIC_SUPABASE_URL: "https://projalpha.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "sb_publishable_demo_public_token",
      SUPABASE_SERVICE_ROLE_KEY: "sb_secret_super_secret_token",
    });
    expect(secretFmt.serverKeyFormat).toBe("secret_key");
    expect(secretFmt.serverKeyValid).toBe(true);
  });
});
