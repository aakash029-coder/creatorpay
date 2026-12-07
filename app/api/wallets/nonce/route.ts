import crypto from "node:crypto";
import { z } from "zod";
import { apiError, apiOk } from "@/lib/api/response";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { getPublicEnv } from "@/lib/config/env";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { buildWalletVerificationMessage } from "@/lib/solana/wallet-auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { solanaAddressSchema } from "@/lib/validation/schemas";

const nonceRequestSchema = z.object({
  walletAddress: solanaAddressSchema,
});

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`wallet-nonce:${ip}`, {
    maxRequests: 15,
    windowMs: 60_000,
  });

  if (!limit.allowed) {
    return apiError("RATE_LIMITED", "Too many wallet verification attempts.", 429, undefined, {
      "Retry-After": String(limit.retryAfterSeconds),
    });
  }

  const env = getPublicEnv();
  if (env.NEXT_PUBLIC_APP_MODE === "demo") {
    return apiError(
      "DEMO_MODE_WALLET_PREVIEW",
      "Cryptographic wallet linking to the database requires production mode.",
      400
    );
  }

  const user = await getAuthenticatedUser();
  if (!user) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }

  try {
    const body: unknown = await request.json();
    const parsed = nonceRequestSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        "INVALID_WALLET_ADDRESS",
        parsed.error.issues[0]?.message ?? "Enter a valid Solana wallet address.",
        400
      );
    }

    const nonce = crypto.randomBytes(24).toString("hex");
    const issuedAt = new Date();
    const expiresAt = new Date(issuedAt.getTime() + 5 * 60_000);
    const messageToSign = buildWalletVerificationMessage({
      walletAddress: parsed.data.walletAddress,
      nonce,
      network: env.NEXT_PUBLIC_SOLANA_NETWORK,
      issuedAtIso: issuedAt.toISOString(),
      expiresAtIso: expiresAt.toISOString(),
    });

    const admin = createSupabaseAdminClient();
    const { error } = await admin.from("wallet_verification_nonces").insert({
      user_id: user.id,
      wallet_address: parsed.data.walletAddress,
      nonce,
      expires_at: expiresAt.toISOString(),
    });

    if (error) {
      return apiError("NONCE_CREATE_FAILED", "Could not issue wallet verification challenge.", 500);
    }

    return apiOk({
      nonce,
      messageToSign,
      expiresAt: expiresAt.toISOString(),
    });
  } catch {
    return apiError("INVALID_REQUEST", "Invalid wallet nonce request.", 400);
  }
}
