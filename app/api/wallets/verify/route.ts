import { z } from "zod";
import { apiError, apiOk } from "@/lib/api/response";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { getPublicEnv } from "@/lib/config/env";
import { getOwnCreatorProfile } from "@/lib/db/creators";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import {
  buildWalletVerificationMessage,
  verifyWalletMessageSignature,
} from "@/lib/solana/wallet-auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { solanaAddressSchema } from "@/lib/validation/schemas";

const verifyWalletSchema = z.object({
  walletAddress: solanaAddressSchema,
  nonce: z.string().min(16).max(128),
  signatureBase64: z.string().min(32).max(256),
  issuedAtIso: z.string().datetime(),
  expiresAtIso: z.string().datetime(),
});

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`wallet-verify:${ip}`, {
    maxRequests: 15,
    windowMs: 60_000,
  });

  if (!limit.allowed) {
    return apiError("RATE_LIMITED", "Too many verification attempts.", 429, undefined, {
      "Retry-After": String(limit.retryAfterSeconds),
    });
  }

  const env = getPublicEnv();
  if (env.NEXT_PUBLIC_APP_MODE === "demo") {
    return apiError(
      "DEMO_MODE_WALLET_PREVIEW",
      "Wallet verification persistence requires production mode.",
      400
    );
  }

  const user = await getAuthenticatedUser();
  if (!user) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }

  const profile = await getOwnCreatorProfile(user.id);
  if (!profile) {
    return apiError("PROFILE_REQUIRED", "Create your creator profile before linking a wallet.", 404);
  }

  try {
    const body: unknown = await request.json();
    const parsed = verifyWalletSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        "INVALID_VERIFICATION_PAYLOAD",
        parsed.error.issues[0]?.message ?? "Invalid wallet verification payload.",
        400
      );
    }

    const admin = createSupabaseAdminClient();
    const nowIso = new Date().toISOString();

    // 1. Reconstruct exact expected challenge message and verify Ed25519 signature
    const expectedMessage = buildWalletVerificationMessage({
      walletAddress: parsed.data.walletAddress,
      nonce: parsed.data.nonce,
      network: env.NEXT_PUBLIC_SOLANA_NETWORK,
      issuedAtIso: parsed.data.issuedAtIso,
      expiresAtIso: parsed.data.expiresAtIso,
    });

    const signatureValid = await verifyWalletMessageSignature({
      walletAddress: parsed.data.walletAddress,
      message: expectedMessage,
      signatureBase64: parsed.data.signatureBase64,
    });

    if (!signatureValid) {
      return apiError(
        "INVALID_WALLET_SIGNATURE",
        "Wallet signature did not match the verification message.",
        400
      );
    }

    // 2. Atomically consume single-use nonce (prevents replay attacks)
    const { data: consumedNonce, error: consumeErr } = await admin
      .from("wallet_verification_nonces")
      .update({ consumed_at: nowIso })
      .eq("nonce", parsed.data.nonce)
      .eq("user_id", user.id)
      .eq("wallet_address", parsed.data.walletAddress)
      .is("consumed_at", null)
      .gt("expires_at", nowIso)
      .select("id")
      .maybeSingle();

    if (consumeErr || !consumedNonce) {
      return apiError(
        "NONCE_EXPIRED_OR_USED",
        "Verification challenge expired or was already used. Request a new challenge.",
        409
      );
    }

    // 3. Switch primary payout wallet for this network cleanly
    await admin
      .from("wallets")
      .update({ is_primary: false })
      .eq("creator_id", profile.id)
      .eq("network", env.NEXT_PUBLIC_SOLANA_NETWORK);

    const { data: verifiedWallet, error: upsertErr } = await admin
      .from("wallets")
      .upsert(
        {
          creator_id: profile.id,
          wallet_address: parsed.data.walletAddress,
          network: env.NEXT_PUBLIC_SOLANA_NETWORK,
          is_verified: true,
          is_primary: true,
          verified_at: nowIso,
        },
        { onConflict: "creator_id,wallet_address,network" }
      )
      .select("id, wallet_address, network, is_verified, is_primary, verified_at")
      .single();

    if (upsertErr || !verifiedWallet) {
      return apiError("WALLET_SAVE_FAILED", "Could not save verified wallet.", 500);
    }

    return apiOk({ verified: true, wallet: verifiedWallet });
  } catch {
    return apiError("WALLET_VERIFY_ERROR", "Could not verify wallet ownership.", 400);
  }
}
