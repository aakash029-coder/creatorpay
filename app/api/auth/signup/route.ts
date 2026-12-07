import { NextResponse } from "next/server";
import { apiError, apiOk } from "@/lib/api/response";
import { ensurePermanentCreatorHandle, buildCreatorHandlePrefix } from "@/lib/auth/handles";
import { getPublicEnv } from "@/lib/config/env";
import { logger } from "@/lib/logging/logger";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server";
import { signupSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const ipLimit = checkRateLimit(`auth-signup:ip:${ip}`, {
    maxRequests: 8,
    windowMs: 60_000,
  });

  if (!ipLimit.allowed) {
    return apiError(
      "RATE_LIMITED",
      "Too many registration attempts. Please wait a moment and try again.",
      429,
      undefined,
      { "Retry-After": String(ipLimit.retryAfterSeconds) }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Invalid registration payload.", 400);
  }

  const parsed = signupSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Please review the highlighted registration fields.",
      400
    );
  }

  const { fullName, email, password } = parsed.data;
  const env = getPublicEnv();

  if (env.NEXT_PUBLIC_APP_MODE === "demo") {
    const sampleHandle = `${buildCreatorHandlePrefix(fullName)}48291`;
    return apiOk({
      mode: "demo",
      email,
      handle: sampleHandle,
      emailSent: false,
      message:
        "Local preview validated your details. Switch to production mode with Supabase configured to register real accounts and send verification emails.",
    });
  }

  try {
    const origin = new URL(request.url).origin;
    const supabase = await createSupabaseServerClient();

    const { data, error: signUpErr } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${origin}/auth/callback`,
        data: {
          full_name: fullName,
          display_name: fullName,
        },
      },
    });

    if (signUpErr) {
      const code = (signUpErr as { code?: string }).code ?? "";
      const lowerMsg = signUpErr.message.toLowerCase();

      if (code === "over_email_send_rate_limit" || signUpErr.status === 429) {
        return apiError(
          "EMAIL_RATE_LIMITED",
          "Too many verification emails were sent recently. Please wait a minute before trying again.",
          429
        );
      }

      if (code === "email_address_not_authorized") {
        return apiError(
          "SMTP_NOT_CONFIGURED",
          "Email delivery is restricted until custom SMTP is enabled for this Supabase project.",
          503
        );
      }

      if (code === "user_already_exists" || lowerMsg.includes("already registered")) {
        return apiError(
          "EMAIL_ALREADY_REGISTERED",
          "An account with this email already exists. Try signing in or resetting your password.",
          409
        );
      }

      if (code === "weak_password" || lowerMsg.includes("password")) {
        return apiError(
          "WEAK_PASSWORD",
          "Choose a stronger password with at least 8 characters, including a letter and a number.",
          400
        );
      }

      logger.warn("Signup failed", { code, status: signUpErr.status });
      return apiError(
        "SIGNUP_FAILED",
        "We could not create your account right now. Please verify your details and try again.",
        400
      );
    }

    // Supabase obfuscates duplicate emails when confirmations are enabled by returning identities: []
    const identities = data.user?.identities ?? [];
    if (!data.user || identities.length === 0) {
      return apiError(
        "EMAIL_ALREADY_REGISTERED",
        "An account with this email already exists. Please sign in or reset your password.",
        409
      );
    }

    // Ensure the permanent Creator Handle was atomically assigned to this user UUID
    const admin = createSupabaseAdminClient();
    let assignedHandle: string;
    try {
      assignedHandle = await ensurePermanentCreatorHandle(admin, data.user.id, fullName);
    } catch (handleErr) {
      // Recover cleanly: delete half-provisioned auth user so the user can retry without stuck state
      logger.error("Handle assignment failed after auth signup; rolling back user", {
        userId: data.user.id,
        reason: handleErr instanceof Error ? handleErr.message : "unknown",
      });
      await admin.auth.admin.deleteUser(data.user.id).catch(() => {});
      return apiError(
        "HANDLE_ASSIGNMENT_FAILED",
        "We could not assign your permanent Creator Handle right now. Please try signing up again.",
        500
      );
    }

    // Never keep an unverified account signed in across cookies before confirmation
    const isVerified = Boolean(data.user.email_confirmed_at);
    if (data.session && !isVerified) {
      await supabase.auth.signOut().catch(() => {});
    }

    return NextResponse.json(
      {
        ok: true,
        data: {
          mode: "production",
          email,
          handle: assignedHandle,
          creatorPath: `/@${assignedHandle}`,
          emailSent: true,
          requiresEmailVerification: !isVerified,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    logger.error("Unexpected signup service error", {
      message: err instanceof Error ? err.message : "unknown",
    });
    return apiError(
      "AUTH_SERVICE_UNAVAILABLE",
      "Authentication service is temporarily unavailable. Please try again shortly.",
      503
    );
  }
}
