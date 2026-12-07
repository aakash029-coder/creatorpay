import { apiError, apiOk } from "@/lib/api/response";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { getPublicEnv } from "@/lib/config/env";
import { getOwnCreatorProfile, upsertOwnCreatorProfile } from "@/lib/db/creators";
import { createInitialDemoState } from "@/lib/demo/sample-data";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
  const env = getPublicEnv();
  if (env.NEXT_PUBLIC_APP_MODE === "demo") {
    const demo = createInitialDemoState().profile;
    return apiOk({
      mode: "demo",
      profile: demo,
      walletId: demo.walletAddress ? "demo-wallet-1" : null,
      walletAddress: demo.walletAddress,
    });
  }

  const user = await getAuthenticatedUser();
  if (!user) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }

  try {
    const profile = await getOwnCreatorProfile(user.id);
    let walletId: string | null = null;
    let walletAddress: string | null = null;

    if (profile) {
      const supabase = await createSupabaseServerClient();
      const { data: wallet } = await supabase
        .from("wallets")
        .select("id, wallet_address")
        .eq("creator_id", profile.id)
        .eq("network", env.NEXT_PUBLIC_SOLANA_NETWORK)
        .eq("is_verified", true)
        .eq("is_primary", true)
        .maybeSingle();

      walletId = (wallet?.id as string | null) ?? null;
      walletAddress = (wallet?.wallet_address as string | null) ?? null;
    }

    return apiOk({ mode: "production", profile, walletId, walletAddress });
  } catch {
    return apiError("PROFILE_LOAD_FAILED", "Could not load your creator profile.", 500);
  }
}

export async function PATCH(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`profile-patch:${ip}`, {
    maxRequests: 20,
    windowMs: 60_000,
  });

  if (!limit.allowed) {
    return apiError("RATE_LIMITED", "Too many profile updates.", 429, undefined, {
      "Retry-After": String(limit.retryAfterSeconds),
    });
  }

  const env = getPublicEnv();
  if (env.NEXT_PUBLIC_APP_MODE === "demo") {
    return apiError(
      "DEMO_READ_ONLY_API",
      "Profile edits are persisted locally in Demo Mode.",
      400
    );
  }

  const user = await getAuthenticatedUser();
  if (!user) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }

  try {
    const body: unknown = await request.json();
    const updated = await upsertOwnCreatorProfile(user.id, body);
    return apiOk({ profile: updated });
  } catch (err) {
    return apiError(
      "PROFILE_UPDATE_FAILED",
      err instanceof Error ? err.message : "Could not save profile.",
      400
    );
  }
}
