import { signature } from "@solana/kit";
import { z } from "zod";
import { apiError, apiOk } from "@/lib/api/response";
import { getPublicEnv, getServerEnv } from "@/lib/config/env";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { createServerSolanaRpc } from "@/lib/solana/client";
import { getExplorerTxUrl } from "@/lib/solana/config";
import {
  type RpcTransactionSnapshot,
  verifyUsdcTransactionSnapshot,
} from "@/lib/solana/verify-transaction";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

const verifyPaymentBodySchema = z.object({
  intentId: z.string().uuid("Invalid payment intent ID."),
  transactionSignature: z.string().min(64, "Invalid transaction signature.").max(128),
});

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`payment-verify:${ip}`, {
    maxRequests: 30,
    windowMs: 60_000,
  });

  if (!limit.allowed) {
    return apiError("RATE_LIMITED", "Too many verification requests. Retry shortly.", 429, undefined, {
      "Retry-After": String(limit.retryAfterSeconds),
    });
  }

  const pubEnv = getPublicEnv();
  if (pubEnv.NEXT_PUBLIC_APP_MODE === "demo") {
    return apiError(
      "DEMO_MODE_SIMULATION_ONLY",
      "Live transaction verification is disabled in Demo Mode.",
      400
    );
  }

  try {
    const body: unknown = await request.json();
    const parsed = verifyPaymentBodySchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        "INVALID_VERIFY_PAYLOAD",
        parsed.error.issues[0]?.message ?? "Invalid verification request.",
        400
      );
    }

    const { intentId, transactionSignature } = parsed.data;
    const serverEnv = getServerEnv();
    const admin = createSupabaseAdminClient();

    // 1. Load server-authoritative payment intent
    const { data: intentRow, error: intentErr } = await admin
      .from("payments")
      .select(
        "id, creator_id, membership_plan_id, payment_type, creator_wallet_address, token_mint_address, amount_base_units, network, status, transaction_signature, confirmed_at"
      )
      .eq("id", intentId)
      .maybeSingle();

    if (intentErr || !intentRow) {
      return apiError("INTENT_NOT_FOUND", "Payment intent not found.", 404);
    }

    // Idempotent return if this exact intent + signature was already confirmed
    if (
      intentRow.status === "confirmed" &&
      intentRow.transaction_signature === transactionSignature
    ) {
      return apiOk({
        status: "confirmed",
        intentId: intentRow.id,
        transactionSignature,
        explorerUrl: getExplorerTxUrl(transactionSignature, intentRow.network),
        confirmedAt: intentRow.confirmed_at,
      });
    }

    if (intentRow.status === "confirmed" || intentRow.status === "rejected" || intentRow.status === "failed") {
      return apiError(
        "PAYMENT_TERMINAL_STATE",
        `Payment is already finalized as ${intentRow.status}.`,
        409
      );
    }

    // 2. Duplicate signature protection across other intents on this network
    const { data: duplicate } = await admin
      .from("payments")
      .select("id")
      .eq("network", intentRow.network)
      .eq("transaction_signature", transactionSignature)
      .neq("id", intentId)
      .maybeSingle();

    if (duplicate) {
      return apiError(
        "DUPLICATE_SIGNATURE",
        "This transaction signature has already been claimed by another payment.",
        409
      );
    }

    // 3. Record 'submitted' transition if still pending
    if (intentRow.status === "pending") {
      await admin
        .from("payments")
        .update({
          status: "submitted",
          transaction_signature: transactionSignature,
        })
        .eq("id", intentId)
        .eq("status", "pending");

      await admin.from("payment_events").insert({
        payment_id: intentId,
        previous_status: "pending",
        new_status: "submitted",
        event_source: "api_payments_verify",
        metadata: { transactionSignature },
      });
    }

    // 4. Fetch transaction independently from configured Solana RPC
    const rpc = createServerSolanaRpc(serverEnv.SOLANA_RPC_URL);
    let txSnapshot: RpcTransactionSnapshot | null = null;
    try {
      const rpcTx = await rpc
        .getTransaction(signature(transactionSignature), {
          encoding: "jsonParsed",
          commitment: "confirmed",
          maxSupportedTransactionVersion: 0,
        })
        .send();
      txSnapshot = rpcTx as unknown as RpcTransactionSnapshot | null;
    } catch {
      return apiOk(
        {
          status: "submitted",
          retryable: true,
          message: "Solana RPC is confirming the transaction. Please retry shortly.",
        },
        202
      );
    }

    const outcome = await verifyUsdcTransactionSnapshot(
      {
        id: intentRow.id as string,
        creatorWalletAddress: intentRow.creator_wallet_address as string,
        amountBaseUnits: BigInt(intentRow.amount_base_units),
        network: intentRow.network,
        tokenMintAddress: intentRow.token_mint_address as string,
      },
      transactionSignature,
      txSnapshot
    );

    if (!outcome.verified && outcome.outcomeStatus === "pending") {
      return apiOk(
        {
          status: "submitted",
          retryable: true,
          message: outcome.reason,
        },
        202
      );
    }

    if (!outcome.verified) {
      await admin.rpc("finalize_payment_verification", {
        p_payment_id: intentId,
        p_new_status: outcome.outcomeStatus,
        p_signature: transactionSignature,
        p_supporter_wallet: null,
        p_failure_reason: outcome.reason,
        p_metadata: { code: outcome.code },
      });

      return apiError(outcome.code, outcome.reason, 400);
    }

    // 5. Atomic database confirmation via finalize_payment_verification RPC
    const { data: finalized, error: finalizeErr } = await admin.rpc(
      "finalize_payment_verification",
      {
        p_payment_id: intentId,
        p_new_status: "confirmed",
        p_signature: transactionSignature,
        p_supporter_wallet: outcome.supporterWallet,
        p_failure_reason: null,
        p_metadata: {
          destinationAta: outcome.destinationAta,
          transferredBaseUnits: outcome.transferredBaseUnits,
        },
      }
    );

    if (finalizeErr) {
      if (finalizeErr.code === "23505") {
        return apiError(
          "DUPLICATE_SIGNATURE",
          "Transaction signature has already been credited.",
          409
        );
      }
      return apiError("FINALIZE_FAILED", "Could not finalize confirmed payment.", 500);
    }

    // 6. Track manual monthly membership renewal period when applicable
    if (intentRow.payment_type === "membership" && intentRow.membership_plan_id) {
      const now = new Date();
      const renewal = new Date(now.getTime() + 30 * 86_400_000);
      await admin.from("supporter_memberships").upsert(
        {
          creator_id: intentRow.creator_id,
          membership_plan_id: intentRow.membership_plan_id,
          supporter_wallet_address: outcome.supporterWallet,
          last_payment_id: intentId,
          last_payment_at: now.toISOString(),
          suggested_renewal_at: renewal.toISOString(),
          status: "active",
          cancelled_at: null,
        },
        { onConflict: "membership_plan_id,supporter_wallet_address" }
      );
    }

    return apiOk({
      status: "confirmed",
      intentId,
      transactionSignature,
      explorerUrl: getExplorerTxUrl(transactionSignature, intentRow.network),
      confirmedAt: finalized?.confirmed_at ?? new Date().toISOString(),
    });
  } catch {
    return apiError("VERIFICATION_ERROR", "Could not verify Solana transaction.", 400);
  }
}
