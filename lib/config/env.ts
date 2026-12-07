import { z } from "zod";

export const APP_MODES = ["demo", "production"] as const;
export type AppMode = (typeof APP_MODES)[number];

export const SOLANA_NETWORKS = ["solana:devnet", "solana:mainnet"] as const;
export type SolanaNetwork = (typeof SOLANA_NETWORKS)[number];

const publicEnvSchema = z.object({
  NEXT_PUBLIC_APP_MODE: z.enum(APP_MODES).default("demo"),
  NEXT_PUBLIC_APP_URL: z.string().trim().url().default("http://localhost:3000"),
  NEXT_PUBLIC_SOLANA_NETWORK: z.enum(SOLANA_NETWORKS).default("solana:devnet"),
  NEXT_PUBLIC_SOLANA_RPC_URL: z.string().trim().url().default("https://api.devnet.solana.com"),
  NEXT_PUBLIC_SUPABASE_URL: z.string().trim().url().optional().or(z.literal("")),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().trim().optional().or(z.literal("")),
});

const serverEnvSchema = publicEnvSchema.extend({
  SOLANA_RPC_URL: z.string().trim().url().default("https://api.devnet.solana.com"),
  SUPABASE_SERVICE_ROLE_KEY: z.string().trim().optional().or(z.literal("")),
  ADMIN_ALLOWED_EMAILS: z.string().trim().optional().or(z.literal("")),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;
export type ServerEnv = z.infer<typeof serverEnvSchema>;

/**
 * Parses and validates public environment variables safe for both client and server.
 */
export function getPublicEnv(
  raw: Record<string, string | undefined> = {
    NEXT_PUBLIC_APP_MODE: process.env.NEXT_PUBLIC_APP_MODE,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_SOLANA_NETWORK: process.env.NEXT_PUBLIC_SOLANA_NETWORK,
    NEXT_PUBLIC_SOLANA_RPC_URL: process.env.NEXT_PUBLIC_SOLANA_RPC_URL,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  }
): PublicEnv {
  const normalized = Object.fromEntries(
    Object.entries(raw).map(([k, v]) => [k, v?.trim() === "" ? undefined : v?.trim()])
  );
  const parsed = publicEnvSchema.parse(normalized);

  if (
    parsed.NEXT_PUBLIC_APP_MODE === "production" &&
    (!parsed.NEXT_PUBLIC_SUPABASE_URL || !parsed.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  ) {
    throw new Error(
      "Production mode requires NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY."
    );
  }

  return parsed;
}

/**
 * Parses and validates server-only environment variables.
 * Fails loudly in production mode if required secrets are missing.
 */
export function getServerEnv(raw: Record<string, string | undefined> = process.env): ServerEnv {
  if (typeof window !== "undefined") {
    throw new Error("getServerEnv must never be called in browser code.");
  }

  const normalized = Object.fromEntries(
    Object.entries({
      ...raw,
      NEXT_PUBLIC_SUPABASE_ANON_KEY:
        raw.NEXT_PUBLIC_SUPABASE_ANON_KEY || raw.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    }).map(([k, v]) => [k, v?.trim() === "" ? undefined : v?.trim()])
  );
  const parsed = serverEnvSchema.parse(normalized);

  if (parsed.NEXT_PUBLIC_APP_MODE === "production") {
    const missing: string[] = [];
    if (!parsed.NEXT_PUBLIC_SUPABASE_URL) missing.push("NEXT_PUBLIC_SUPABASE_URL");
    if (!parsed.NEXT_PUBLIC_SUPABASE_ANON_KEY) missing.push("NEXT_PUBLIC_SUPABASE_ANON_KEY");
    if (!parsed.SUPABASE_SERVICE_ROLE_KEY) missing.push("SUPABASE_SERVICE_ROLE_KEY");
    if (!parsed.SOLANA_RPC_URL) missing.push("SOLANA_RPC_URL");

    if (missing.length > 0) {
      throw new Error(
        `Missing required production environment variables: ${missing.join(", ")}`
      );
    }
  }

  return parsed;
}

export function isDemoMode(
  env: Pick<PublicEnv, "NEXT_PUBLIC_APP_MODE"> = getPublicEnv()
): boolean {
  return env.NEXT_PUBLIC_APP_MODE === "demo";
}

function decodeJwtPayloadSafe(token: string): { role?: string; ref?: string } | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const json = Buffer.from(parts[1] ?? "", "base64url").toString("utf8");
    const parsed = JSON.parse(json) as { role?: unknown; ref?: unknown };
    return {
      role: typeof parsed.role === "string" ? parsed.role : undefined,
      ref: typeof parsed.ref === "string" ? parsed.ref : undefined,
    };
  } catch {
    return null;
  }
}

function extractSupabaseProjectRef(supabaseUrl?: string): string | null {
  if (!supabaseUrl) return null;
  try {
    const host = new URL(supabaseUrl).hostname;
    const match = /^([a-z0-9-]+)\.supabase\.co$/i.exec(host);
    return match?.[1] ?? null;
  } catch {
    return null;
  }
}

export interface SafeSupabaseDiagnostics {
  publicKeyConfigured: boolean;
  publicKeyFormat: "publishable" | "anon_jwt" | "invalid" | "missing";
  serverKeyConfigured: boolean;
  serverKeyFormat:
    | "secret_key"
    | "service_role_jwt"
    | "wrong_role_jwt"
    | "publishable_in_server_slot"
    | "invalid"
    | "missing";
  serverKeyValid: boolean;
  projectRefMatchesUrl: boolean | null;
  appUrlIsLocalhost: boolean;
}

/**
 * Returns non-secret configuration diagnostics for server health checks and verification.
 * Never returns or logs credential values, key prefixes, or full URLs.
 */
export function getSafeSupabaseDiagnostics(
  raw: Record<string, string | undefined> = process.env
): SafeSupabaseDiagnostics {
  if (typeof window !== "undefined") {
    throw new Error("getSafeSupabaseDiagnostics must run strictly on the server.");
  }

  const supabaseUrl = raw.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
  const publicKey =
    (raw.NEXT_PUBLIC_SUPABASE_ANON_KEY || raw.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)?.trim() || "";
  const serverKey = raw.SUPABASE_SERVICE_ROLE_KEY?.trim() || "";
  const appUrl = raw.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000";

  let publicKeyFormat: SafeSupabaseDiagnostics["publicKeyFormat"] = "missing";
  if (publicKey) {
    if (publicKey.startsWith("sb_publishable_")) {
      publicKeyFormat = "publishable";
    } else {
      const claims = decodeJwtPayloadSafe(publicKey);
      publicKeyFormat = claims?.role === "anon" ? "anon_jwt" : "invalid";
    }
  }

  let serverKeyFormat: SafeSupabaseDiagnostics["serverKeyFormat"] = "missing";
  let serverKeyRef: string | null = null;
  if (serverKey) {
    if (serverKey.startsWith("sb_secret_")) {
      serverKeyFormat = "secret_key";
    } else if (serverKey.startsWith("sb_publishable_")) {
      serverKeyFormat = "publishable_in_server_slot";
    } else {
      const claims = decodeJwtPayloadSafe(serverKey);
      if (claims?.role === "service_role") {
        serverKeyFormat = "service_role_jwt";
        serverKeyRef = claims.ref ?? null;
      } else if (claims?.role) {
        serverKeyFormat = "wrong_role_jwt";
        serverKeyRef = claims.ref ?? null;
      } else {
        serverKeyFormat = "invalid";
      }
    }
  }

  const urlRef = extractSupabaseProjectRef(supabaseUrl);
  const projectRefMatchesUrl =
    urlRef && serverKeyRef ? urlRef === serverKeyRef : null;

  return {
    publicKeyConfigured: publicKeyFormat === "publishable" || publicKeyFormat === "anon_jwt",
    publicKeyFormat,
    serverKeyConfigured: Boolean(serverKey),
    serverKeyFormat,
    serverKeyValid:
      (serverKeyFormat === "secret_key" || serverKeyFormat === "service_role_jwt") &&
      projectRefMatchesUrl !== false,
    projectRefMatchesUrl,
    appUrlIsLocalhost: appUrl.includes("localhost") || appUrl.includes("127.0.0.1"),
  };
}
