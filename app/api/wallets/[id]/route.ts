import { z } from "zod";
import { apiError, apiOk } from "@/lib/api/response";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { getPublicEnv } from "@/lib/config/env";
import { getOwnCreatorProfile } from "@/lib/db/creators";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const env = getPublicEnv();
  if (env.NEXT_PUBLIC_APP_MODE === "demo") {
    return apiError("DEMO_MODE_WALLET_PREVIEW", "Demo wallets are managed locally.", 400);
  }

  const user = await getAuthenticatedUser();
  if (!user) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }

  const profile = await getOwnCreatorProfile(user.id);
  if (!profile) {
    return apiError("PROFILE_REQUIRED", "Creator profile not found.", 404);
  }

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return apiError("INVALID_ID", "Invalid wallet ID.", 400);
  }

  const supabase = await createSupabaseServerClient();
  const { data: targetWallet, error: lookupError } = await supabase
    .from("wallets")
    .select("id, is_primary, is_verified")
    .eq("id", id)
    .eq("creator_id", profile.id)
    .maybeSingle();

  if (lookupError) {
    return apiError("LOOKUP_FAILED", "Could not verify wallet status.", 500);
  }

  if (!targetWallet) {
    return apiError("WALLET_NOT_FOUND", "Wallet record not found.", 404);
  }

  // Prevent leaving a published public creator page active without an active primary payout wallet.
  if (profile.is_public && targetWallet.is_primary) {
    return apiError(
      "PAGE_PUBLIC_WALLET_REQUIRED",
      "Unpublish your creator page (set Visibility to Private) before unlinking your active payout wallet.",
      409
    );
  }

  const { error } = await supabase
    .from("wallets")
    .delete()
    .eq("id", id)
    .eq("creator_id", profile.id);

  if (error) {
    return apiError("DELETE_FAILED", "Could not unlink wallet.", 500);
  }

  return apiOk({ unlinked: true });
}
