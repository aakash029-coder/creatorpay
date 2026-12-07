import { apiError, apiOk } from "@/lib/api/response";
import { getPublicEnv } from "@/lib/config/env";
import { createPaymentIntent } from "@/lib/db/payments";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`payment-intent:${ip}`, {
    maxRequests: 25,
    windowMs: 60_000,
  });

  if (!limit.allowed) {
    return apiError(
      "RATE_LIMITED",
      "Too many payment initialization attempts. Please wait a minute.",
      429,
      undefined,
      { "Retry-After": String(limit.retryAfterSeconds) }
    );
  }

  const env = getPublicEnv();
  if (env.NEXT_PUBLIC_APP_MODE === "demo") {
    return apiError(
      "DEMO_MODE_SIMULATION_ONLY",
      "Database payment intents are disabled in Demo Mode.",
      400
    );
  }

  try {
    const body: unknown = await request.json();
    const intent = await createPaymentIntent(body);
    return apiOk(intent, 201);
  } catch (err) {
    return apiError(
      "PAYMENT_INTENT_FAILED",
      err instanceof Error ? err.message : "Could not create payment intent.",
      400
    );
  }
}
