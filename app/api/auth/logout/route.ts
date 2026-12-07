import { apiOk, apiError } from "@/lib/api/response";
import { getPublicEnv } from "@/lib/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST() {
  const env = getPublicEnv();
  if (env.NEXT_PUBLIC_APP_MODE === "demo") {
    return apiOk({ loggedOut: true, mode: "demo" });
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signOut();
    if (error) {
      return apiError("LOGOUT_FAILED", "Could not sign out cleanly.", 500);
    }
    return apiOk({ loggedOut: true, mode: "production" });
  } catch {
    return apiError("LOGOUT_ERROR", "Authentication service unavailable.", 503);
  }
}
