import { z } from "zod";
import { apiError, apiOk } from "@/lib/api/response";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { getPublicEnv } from "@/lib/config/env";
import { getOwnCreatorProfile } from "@/lib/db/creators";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const patchPlanSchema = z.object({
  isActive: z.boolean().optional(),
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().min(5).max(280).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const env = getPublicEnv();
  if (env.NEXT_PUBLIC_APP_MODE === "demo") {
    return apiError("DEMO_READ_ONLY_API", "Demo memberships are stored locally.", 400);
  }

  const user = await getAuthenticatedUser();
  if (!user) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }

  const profile = await getOwnCreatorProfile(user.id);
  if (!profile) {
    return apiError("PROFILE_REQUIRED", "Creator profile required.", 404);
  }

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return apiError("INVALID_ID", "Invalid membership tier ID.", 400);
  }

  try {
    const body: unknown = await request.json();
    const parsed = patchPlanSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("INVALID_MEMBERSHIP", "Invalid membership update fields.", 400);
    }

    const updates: Record<string, unknown> = {};
    if (parsed.data.isActive !== undefined) updates.is_active = parsed.data.isActive;
    if (parsed.data.name !== undefined) updates.name = parsed.data.name;
    if (parsed.data.description !== undefined) updates.description = parsed.data.description;

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("membership_plans")
      .update(updates)
      .eq("id", id)
      .eq("creator_id", profile.id)
      .select()
      .maybeSingle();

    if (error || !data) {
      return apiError("NOT_FOUND", "Membership tier not found.", 404);
    }

    return apiOk({ plan: data });
  } catch {
    return apiError("UPDATE_FAILED", "Could not update membership tier.", 400);
  }
}
