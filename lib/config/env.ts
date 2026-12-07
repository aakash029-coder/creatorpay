import { z } from "zod";

export const APP_MODES = ["demo", "production"] as const;
export type AppMode = (typeof APP_MODES)[number];

export const SOLANA_NETWORKS = ["solana:devnet", "solana:mainnet"] as const;
export type SolanaNetwork = (typeof SOLANA_NETWORKS)[number];

const publicEnvSchema = z.object({
  NEXT_PUBLIC_APP_MODE: z.enum(APP_MODES).default("demo"),
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  NEXT_PUBLIC_SOLANA_NETWORK: z.enum(SOLANA_NETWORKS).default("solana:devnet"),
  NEXT_PUBLIC_SOLANA_RPC_URL: z.string().url().default("https://api.devnet.solana.com"),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional().or(z.literal("")),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().optional().or(z.literal("")),
});

const serverEnvSchema = publicEnvSchema.extend({
  SOLANA_RPC_URL: z.string().url().default("https://api.devnet.solana.com"),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional().or(z.literal("")),
  ADMIN_ALLOWED_EMAILS: z.string().optional().or(z.literal("")),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;
export type ServerEnv = z.infer<typeof serverEnvSchema>;

/**
 * Parses and validates public environment variables safe for both client and server.
 */
export function getPublicEnv(raw: Record<string, string | undefined> = {
  NEXT_PUBLIC_APP_MODE: process.env.NEXT_PUBLIC_APP_MODE,
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  NEXT_PUBLIC_SOLANA_NETWORK: process.env.NEXT_PUBLIC_SOLANA_NETWORK,
  NEXT_PUBLIC_SOLANA_RPC_URL: process.env.NEXT_PUBLIC_SOLANA_RPC_URL,
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
}): PublicEnv {
  const normalized = Object.fromEntries(
    Object.entries(raw).map(([k, v]) => [k, v === "" ? undefined : v])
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
    Object.entries(raw).map(([k, v]) => [k, v === "" ? undefined : v])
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

export function isDemoMode(env: Pick<PublicEnv, "NEXT_PUBLIC_APP_MODE"> = getPublicEnv()): boolean {
  return env.NEXT_PUBLIC_APP_MODE === "demo";
}
