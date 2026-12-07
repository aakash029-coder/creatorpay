import { z } from "zod";
import { apiError, apiOk } from "@/lib/api/response";
import { getPublicEnv } from "@/lib/config/env";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { usernameSchema } from "@/lib/validation/schemas";

const reportSchema = z.object({
  creatorUsername: usernameSchema,
  reason: z.string().trim().min(3, "Provide a brief reason.").max(120),
  note: z.string().trim().max(280).optional(),
});

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`abuse-report:${ip}`, {
    maxRequests: 5,
    windowMs: 300_000,
  });

  if (!limit.allowed) {
    return apiError("RATE_LIMITED", "Too many reports submitted.", 429, undefined, {
      "Retry-After": String(limit.retryAfterSeconds),
    });
  }

  try {
    const body: unknown = await request.json();
    const parsed = reportSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        "INVALID_REPORT",
        parsed.error.issues[0]?.message ?? "Invalid abuse report.",
        400
      );
    }

    const env = getPublicEnv();
    if (env.NEXT_PUBLIC_APP_MODE === "demo") {
      return apiOk({ submitted: true, mode: "demo" }, 201);
    }

    const admin = createSupabaseAdminClient();
    const { data: creator } = await admin
      .from("creator_profiles")
      .select("id")
      .eq("username", parsed.data.creatorUsername)
      .maybeSingle();

    if (!creator) {
      return apiError("CREATOR_NOT_FOUND", "Creator page not found.", 404);
    }

    const { error } = await admin.from("abuse_reports").insert({
      creator_id: creator.id,
      reason: parsed.data.reason,
      reporter_note: parsed.data.note ?? null,
    });

    if (error) {
      return apiError("REPORT_FAILED", "Could not submit report.", 500);
    }

    return apiOk({ submitted: true }, 201);
  } catch {
    return apiError("INVALID_REQUEST", "Invalid report request.", 400);
  }
}
