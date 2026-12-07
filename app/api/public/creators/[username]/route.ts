import { apiError, apiOk } from "@/lib/api/response";
import { getPublicCreatorByUsername } from "@/lib/db/creators";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

export async function GET(
  request: Request,
  context: { params: Promise<{ username: string }> }
) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`public-creator:${ip}`, {
    maxRequests: 60,
    windowMs: 60_000,
  });

  if (!limit.allowed) {
    return apiError(
      "RATE_LIMITED",
      "Too many requests. Please slow down.",
      429,
      undefined,
      { "Retry-After": String(limit.retryAfterSeconds) }
    );
  }

  const { username } = await context.params;
  try {
    const creator = await getPublicCreatorByUsername(username);
    if (!creator) {
      return apiError("CREATOR_NOT_FOUND", "Creator payment page is unavailable.", 404);
    }
    return apiOk(creator);
  } catch {
    return apiError("CREATOR_LOAD_FAILED", "Could not load public creator page.", 500);
  }
}
