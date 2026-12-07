import { apiError, apiOk } from "@/lib/api/response";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { checkUsernameAvailability } from "@/lib/db/creators";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

export async function GET(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`check-username:${ip}`, {
    maxRequests: 30,
    windowMs: 60_000,
  });

  if (!limit.allowed) {
    return apiError(
      "RATE_LIMITED",
      "Too many username checks. Please wait a moment.",
      429,
      undefined,
      { "Retry-After": String(limit.retryAfterSeconds) }
    );
  }

  const url = new URL(request.url);
  const username = url.searchParams.get("username") ?? "";

  try {
    const user = await getAuthenticatedUser().catch(() => null);
    const result = await checkUsernameAvailability(
      username,
      user?.mode === "production" ? user.id : undefined
    );
    return apiOk(result);
  } catch {
    return apiError("USERNAME_CHECK_FAILED", "Could not validate username right now.", 500);
  }
}
