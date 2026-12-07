import { apiError, apiOk } from "@/lib/api/response";
import { sanitizeRedirectPath } from "@/lib/auth/session";
import { getPublicEnv } from "@/lib/config/env";
import { logger } from "@/lib/logging/logger";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server";
import { isEmailLike, loginSchema, normalizeHandle } from "@/lib/validation/schemas";

const GENERIC_INVALID_AUTH_MSG =
  "Invalid credentials. Check your email address or Creator Handle and password.";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const ipLimit = checkRateLimit(`auth-login:ip:${ip}`, {
    maxRequests: 15,
    windowMs: 60_000,
  });

  if (!ipLimit.allowed) {
    return apiError(
      "RATE_LIMITED",
      "Too many sign-in attempts. Please wait a minute and try again.",
      429,
      undefined,
      { "Retry-After": String(ipLimit.retryAfterSeconds) }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Invalid sign-in payload.", 400);
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Check your login details.",
      400
    );
  }

  const { identifier, password } = parsed.data;
  const redirectParam =
    typeof (body as { redirectTo?: unknown })?.redirectTo === "string"
      ? (body as { redirectTo: string }).redirectTo
      : undefined;
  const safeRedirectTo = sanitizeRedirectPath(redirectParam, "/dashboard");

  const normalizedKey = isEmailLike(identifier)
    ? identifier.trim().toLowerCase()
    : normalizeHandle(identifier);

  const accountLimit = checkRateLimit(`auth-login:id:${normalizedKey}`, {
    maxRequests: 10,
    windowMs: 60_000,
  });

  if (!accountLimit.allowed) {
    return apiError(
      "RATE_LIMITED",
      "Too many sign-in attempts for this account. Please wait a moment.",
      429,
      undefined,
      { "Retry-After": String(accountLimit.retryAfterSeconds) }
    );
  }

  const env = getPublicEnv();
  if (env.NEXT_PUBLIC_APP_MODE === "demo") {
    return apiOk({
      mode: "demo",
      authenticated: false,
      message:
        "Demo Mode active: credentials validated locally. Switch to production mode for Supabase sign-in.",
    });
  }

  try {
    let resolvedEmail: string | null = null;
    let isHandleLogin = false;

    if (isEmailLike(identifier)) {
      resolvedEmail = normalizedKey;
    } else {
      isHandleLogin = true;
      const admin = createSupabaseAdminClient();
      const { data: profileRow, error: lookupErr } = await admin
        .from("creator_profiles")
        .select("username, users!inner(email, account_status)")
        .eq("username", normalizedKey)
        .maybeSingle();

      if (lookupErr) {
        logger.error("Handle lookup failed during login", { message: lookupErr.message });
        return apiError(
          "AUTH_SERVICE_UNAVAILABLE",
          "Unable to verify your Creator Handle right now. Please try again.",
          503
        );
      }

      const rawUsers = profileRow?.users as unknown;
      const linkedUser = Array.isArray(rawUsers)
        ? (rawUsers[0] as { email?: string; account_status?: string } | undefined)
        : (rawUsers as { email?: string; account_status?: string } | null | undefined);

      if (linkedUser?.email && linkedUser.account_status === "active") {
        resolvedEmail = linkedUser.email.toLowerCase();
      }
    }

    if (!resolvedEmail) {
      // Generic message prevents Creator Handle enumeration
      return apiError("INVALID_CREDENTIALS", GENERIC_INVALID_AUTH_MSG, 401);
    }

    const supabase = await createSupabaseServerClient();
    const { data: authData, error: authErr } = await supabase.auth.signInWithPassword({
      email: resolvedEmail,
      password,
    });

    if (authErr || !authData.user) {
      const code = (authErr as { code?: string } | null)?.code ?? "";
      const lowerMsg = authErr?.message?.toLowerCase() ?? "";

      if (code === "email_not_confirmed" || lowerMsg.includes("email not confirmed")) {
        return apiError(
          "EMAIL_NOT_VERIFIED",
          "Your email address is not verified yet. Check your inbox for the verification link.",
          403,
          { canResend: !isHandleLogin }
        );
      }

      if (authErr?.status === 429) {
        return apiError(
          "RATE_LIMITED",
          "Too many authentication attempts. Please wait a moment.",
          429
        );
      }

      return apiError("INVALID_CREDENTIALS", GENERIC_INVALID_AUTH_MSG, 401);
    }

    // Strict verification gate: reject any session whose email is unconfirmed
    if (!authData.user.email_confirmed_at) {
      await supabase.auth.signOut().catch(() => {});
      return apiError(
        "EMAIL_NOT_VERIFIED",
        "Please verify your email address before accessing your dashboard.",
        403,
        { canResend: !isHandleLogin }
      );
    }

    return apiOk({
      mode: "production",
      authenticated: true,
      redirectTo: safeRedirectTo,
    });
  } catch (err) {
    logger.error("Login route exception", {
      message: err instanceof Error ? err.message : "unknown",
    });
    return apiError(
      "AUTH_SERVICE_UNAVAILABLE",
      "Authentication service is unavailable right now. Please try again.",
      503
    );
  }
}
