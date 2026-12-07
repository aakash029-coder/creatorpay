import { cache } from "react";
import { getPublicEnv } from "@/lib/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface AuthenticatedUser {
  id: string;
  email: string;
  emailConfirmedAt: string;
  mode: "demo" | "production";
}

/**
 * Prevents open-redirect vulnerabilities in auth callbacks and password reset flows.
 * Only relative internal paths starting with single "/" are accepted.
 */
export function sanitizeRedirectPath(
  input: string | null | undefined,
  fallback = "/dashboard"
): string {
  if (!input) return fallback;
  const trimmed = input.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return fallback;
  }
  return trimmed;
}

/**
 * Resolves the current verified & authenticated user once per request (React cache).
 * Strictly enforces email verification: unverified accounts return null so they cannot access protected routes.
 */
export const getAuthenticatedUser = cache(async (): Promise<AuthenticatedUser | null> => {
  const env = getPublicEnv();
  if (env.NEXT_PUBLIC_APP_MODE === "demo") {
    return {
      id: "demo-user-id",
      email: "demo-creator@example.com",
      emailConfirmedAt: "2026-01-01T00:00:00.000Z",
      mode: "demo",
    };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user || !user.email || !user.email_confirmed_at) {
    return null;
  }

  return {
    id: user.id,
    email: user.email,
    emailConfirmedAt: user.email_confirmed_at,
    mode: "production",
  };
});
