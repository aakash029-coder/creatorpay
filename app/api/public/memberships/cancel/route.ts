import { z } from "zod";
import { apiError, apiOk } from "@/lib/api/response";
import { getPublicEnv } from "@/lib/config/env";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { verifyWalletMessageSignature } from "@/lib/solana/wallet-auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { solanaAddressSchema } from "@/lib/validation/schemas";

const cancelSchema = z.object({
  supporterMembershipId: z.string().uuid(),
  supporterWallet: solanaAddressSchema,
  signatureBase64: z.string().min(32).max(256),
  timestampIso: z.string().datetime(),
});

export function buildMembershipCancelMessage(params: {
  supporterMembershipId: string;
  supporterWallet: string;
  timestampIso: string;
}): string {
  return [
    "CreatorPay Manual Membership Cancellation",
    `Membership: ${params.supporterMembershipId}`,
    `Wallet: ${params.supporterWallet}`,
    `Timestamp: ${params.timestampIso}`,
  ].join("\n");
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`membership-cancel:${ip}`, {
    maxRequests: 15,
    windowMs: 60_000,
  });

  if (!limit.allowed) {
    return apiError("RATE_LIMITED", "Too many cancellation attempts.", 429, undefined, {
      "Retry-After": String(limit.retryAfterSeconds),
    });
  }

  const env = getPublicEnv();
  if (env.NEXT_PUBLIC_APP_MODE === "demo") {
    return apiOk({ cancelled: true, mode: "demo" });
  }

  try {
    const body: unknown = await request.json();
    const parsed = cancelSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        "INVALID_CANCEL_PAYLOAD",
        parsed.error.issues[0]?.message ?? "Invalid cancellation payload.",
        400
      );
    }

    const ts = Date.parse(parsed.data.timestampIso);
    if (!Number.isFinite(ts) || Math.abs(Date.now() - ts) > 5 * 60_000) {
      return apiError("EXPIRED_REQUEST", "Cancellation signature timestamp expired.", 400);
    }

    const message = buildMembershipCancelMessage({
      supporterMembershipId: parsed.data.supporterMembershipId,
      supporterWallet: parsed.data.supporterWallet,
      timestampIso: parsed.data.timestampIso,
    });

    const valid = await verifyWalletMessageSignature({
      walletAddress: parsed.data.supporterWallet,
      message,
      signatureBase64: parsed.data.signatureBase64,
    });

    if (!valid) {
      return apiError("INVALID_SIGNATURE", "Wallet signature verification failed.", 403);
    }

    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("supporter_memberships")
      .update({
        status: "cancelled",
        cancelled_at: new Date().toISOString(),
      })
      .eq("id", parsed.data.supporterMembershipId)
      .eq("supporter_wallet_address", parsed.data.supporterWallet)
      .select("id, status, cancelled_at")
      .maybeSingle();

    if (error || !data) {
      return apiError("MEMBERSHIP_NOT_FOUND", "Supporter membership not found.", 404);
    }

    return apiOk({ cancelled: true, membership: data });
  } catch {
    return apiError("CANCEL_FAILED", "Could not cancel membership.", 400);
  }
}
