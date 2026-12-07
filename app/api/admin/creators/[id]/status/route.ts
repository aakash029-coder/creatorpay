import { z } from "zod";
import { apiError, apiOk } from "@/lib/api/response";
import { requireAdminUser } from "@/lib/auth/admin";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

const statusBodySchema = z.object({
  accountStatus: z.enum(["active", "suspended"]),
  reason: z.string().trim().min(3, "Audit reason is required.").max(200),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const adminSession = await requireAdminUser();
  if (!adminSession) {
    return apiError("FORBIDDEN", "Administrator authorization required.", 403);
  }

  if (adminSession.mode === "demo") {
    return apiError("DEMO_MODE_READ_ONLY", "Admin status mutations are simulated only in Demo Mode.", 400);
  }

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return apiError("INVALID_USER_ID", "Invalid user ID.", 400);
  }

  try {
    const body: unknown = await request.json();
    const parsed = statusBodySchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        "INVALID_INPUT",
        parsed.error.issues[0]?.message ?? "Invalid account status update.",
        400
      );
    }

    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("users")
      .update({ account_status: parsed.data.accountStatus })
      .eq("id", id)
      .select("id, account_status")
      .maybeSingle();

    if (error || !data) {
      return apiError("USER_NOT_FOUND", "Creator account not found.", 404);
    }

    await admin.from("admin_audit_logs").insert({
      admin_user_id: adminSession.userId,
      action: `account_status_${parsed.data.accountStatus}`,
      target_type: "user",
      target_id: id,
      details: { reason: parsed.data.reason },
    });

    return apiOk({ user: data });
  } catch {
    return apiError("UPDATE_FAILED", "Could not update creator status.", 400);
  }
}
