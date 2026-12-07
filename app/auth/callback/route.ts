import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { getPublicEnv } from "@/lib/config/env";
import { sanitizeRedirectPath } from "@/lib/auth/session";
import { logger } from "@/lib/logging/logger";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const ALLOWED_OTP_TYPES = new Set<EmailOtpType>([
  "signup",
  "email",
  "recovery",
  "email_change",
  "invite",
  "magiclink",
]);

function mapCallbackErrorReason(errorCode: string | null, errorDesc: string | null): string {
  const combined = `${errorCode ?? ""} ${errorDesc ?? ""}`.toLowerCase();
  if (combined.includes("expired") || combined.includes("otp_expired")) {
    return "expired";
  }
  return "invalid";
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const otpTypeParam = url.searchParams.get("type");
  const authError = url.searchParams.get("error");
  const authErrorCode = url.searchParams.get("error_code");
  const authErrorDesc = url.searchParams.get("error_description");
  const rawNext = url.searchParams.get("next");
  const env = getPublicEnv();

  if (env.NEXT_PUBLIC_APP_MODE === "demo") {
    const next = sanitizeRedirectPath(rawNext, "/auth/verified");
    return NextResponse.redirect(new URL(next, url.origin));
  }

  if (authError || authErrorCode) {
    const reason = mapCallbackErrorReason(authErrorCode, authErrorDesc);
    logger.warn("Supabase callback returned link error", {
      errorCode: authErrorCode ?? authError,
    });
    return NextResponse.redirect(
      new URL(`/auth/verified?status=error&reason=${reason}`, url.origin)
    );
  }

  try {
    const supabase = await createSupabaseServerClient();

    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) {
        logger.warn("Auth callback code exchange failed", { message: error.message });
        return NextResponse.redirect(
          new URL("/auth/verified?status=error&reason=expired", url.origin)
        );
      }
    } else if (tokenHash && otpTypeParam && ALLOWED_OTP_TYPES.has(otpTypeParam as EmailOtpType)) {
      const { error } = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type: otpTypeParam as EmailOtpType,
      });
      if (error) {
        logger.warn("Auth callback OTP verify failed", { message: error.message });
        return NextResponse.redirect(
          new URL("/auth/verified?status=error&reason=expired", url.origin)
        );
      }
    }

    // Verify genuine user confirmation status from Supabase Auth (never trust URL params alone)
    const {
      data: { user },
      error: userErr,
    } = await supabase.auth.getUser();

    if (userErr || !user) {
      return NextResponse.redirect(
        new URL("/auth/verified?status=error&reason=invalid", url.origin)
      );
    }

    if (otpTypeParam === "recovery" || rawNext === "/reset-password") {
      return NextResponse.redirect(new URL("/reset-password", url.origin));
    }

    if (!user.email_confirmed_at) {
      return NextResponse.redirect(
        new URL("/auth/verified?status=error&reason=unconfirmed", url.origin)
      );
    }

    return NextResponse.redirect(new URL("/auth/verified", url.origin));
  } catch (err) {
    logger.error("Auth callback unexpected failure", {
      message: err instanceof Error ? err.message : "unknown",
    });
    return NextResponse.redirect(
      new URL("/auth/verified?status=error&reason=unavailable", url.origin)
    );
  }
}
