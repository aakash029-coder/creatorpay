import { z } from "zod";
import { apiError, apiOk } from "@/lib/api/response";
import { getPublicEnv } from "@/lib/config/env";
import { logger } from "@/lib/logging/logger";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const resendSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
});

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const ipLimit = checkRateLimit(`auth-resend:ip:${ip}`, {
    maxRequests: 5,
    windowMs: 60_000,
  });

  if (!ipLimit.allowed) {
    return apiError(
      "RATE_LIMITED",
      `Please wait ${ipLimit.retryAfterSeconds} seconds before requesting another verification email.`,
      429,
      undefined,
      { "Retry-After": String(ipLimit.retryAfterSeconds) }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Invalid request body.", 400);
  }

  const parsed = resendSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Enter a valid email address.",
      400
    );
  }

  const { email } = parsed.data;
  const emailLimit = checkRateLimit(`auth-resend:email:${email}`, {
    maxRequests: 1,
    windowMs: 60_000,
  });

  if (!emailLimit.allowed) {
    return apiError(
      "RESEND_COOLDOWN",
      `Please wait ${emailLimit.retryAfterSeconds} seconds before resending to this email address.`,
      429,
      undefined,
      { "Retry-After": String(emailLimit.retryAfterSeconds) }
    );
  }

  const env = getPublicEnv();
  if (env.NEXT_PUBLIC_APP_MODE === "demo") {
    return apiError(
      "DEMO_MODE",
      "Real verification emails are disabled in local Demo Mode.",
      400
    );
  }

  try {
    const origin = new URL(request.url).origin;
    const supabase = await createSupabaseServerClient();

    const { error } = await supabase.auth.resend({
      type: "signup",
      email,
      options: {
        emailRedirectTo: `${origin}/auth/callback`,
      },
    });

    if (error) {
      const code = (error as { code?: string }).code ?? "";
      if (code === "over_email_send_rate_limit" || error.status === 429) {
        return apiError(
          "EMAIL_RATE_LIMITED",
          "Email sending limit reached temporarily. Please try again in a minute.",
          429
        );
      }

      if (code === "email_address_not_authorized") {
        return apiError(
          "SMTP_NOT_CONFIGURED",
          "Email delivery is restricted until custom SMTP is configured for this Supabase project.",
          503
        );
      }

      logger.warn("Verification email resend failed", { code, status: error.status });
      return apiError(
        "RESEND_FAILED",
        "Could not send the verification email right now. Please try again shortly.",
        400
      );
    }

    return apiOk({
      sent: true,
      cooldownSeconds: 60,
      email,
    });
  } catch {
    return apiError(
      "AUTH_SERVICE_UNAVAILABLE",
      "Unable to reach the verification service. Please try again.",
      503
    );
  }
}
