import { getPublicEnv } from "@/lib/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface AuthenticatedUser {
  id: string;
  email: string;
  mode: "demo" | "production";
}

/**
 * Prevents open-redirect vulnerabilities in auth callbacks and password reset flows.
 * Only relative internal paths starting with single "/" are accepted.
 */
export function sanitizeRedirectPath(input: string | null | undefined, fallback = "/dashboard"): string {
  if (!input) return fallback;
  const trimmed = input.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return fallback;
  }
  return trimmed;
}

/**
 * Resolves the current authenticated user from server-verified Supabase session cookies.
 * Returns null when unauthenticated in production mode.
 */
export async function getAuthenticatedUser(): Promise<AuthenticatedUser | null> {
  const env = getPublicEnv();
  if (env.NEXT_PUBLIC_APP_MODE === "demo") {
    return {
      id: "demo-user-id",
      email: "demo-creator@example.com",
      mode: "demo",
    };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user || !user.email) {
    return null;
  }

  return {
    id: user.id,
    email: user.email,
    mode: "production",
  };
}
