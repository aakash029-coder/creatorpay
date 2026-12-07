import { NextResponse } from "next/server";
import { getPublicEnv } from "@/lib/config/env";
import { sanitizeRedirectPath } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { logger } from "@/lib/logging/logger";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = sanitizeRedirectPath(url.searchParams.get("next"), "/dashboard");
  const env = getPublicEnv();

  if (env.NEXT_PUBLIC_APP_MODE === "demo") {
    return NextResponse.redirect(new URL(next, url.origin));
  }

  if (code) {
    try {
      const supabase = await createSupabaseServerClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        return NextResponse.redirect(new URL(next, url.origin));
      }
      logger.warn("Auth callback code exchange failed", { message: error.message });
    } catch (err) {
      logger.error("Auth callback unexpected failure", {
        message: err instanceof Error ? err.message : "unknown",
      });
    }
  }

  return NextResponse.redirect(new URL("/login?error=auth_callback_failed", url.origin));
}
