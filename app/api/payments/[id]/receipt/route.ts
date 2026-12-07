import { z } from "zod";
import { apiError, apiOk } from "@/lib/api/response";
import { getPublicEnv } from "@/lib/config/env";
import { createInitialDemoState } from "@/lib/demo/sample-data";
import { getExplorerTxUrl } from "@/lib/solana/config";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const env = getPublicEnv();

  if (env.NEXT_PUBLIC_APP_MODE === "demo") {
    const demo = createInitialDemoState();
    const match = demo.payments.find((p) => p.id === id) ?? demo.payments[0];
    if (!match) {
      return apiError("RECEIPT_NOT_FOUND", "Receipt not found.", 404);
    }
    return apiOk({
      mode: "demo",
      id: match.id,
      status: match.status,
      amountBaseUnits: match.amountBaseUnits.toString(),
      paymentType: match.paymentType,
      network: env.NEXT_PUBLIC_SOLANA_NETWORK,
      transactionSignature: match.signature,
      explorerUrl: getExplorerTxUrl(match.signature, env.NEXT_PUBLIC_SOLANA_NETWORK),
      creatorUsername: demo.profile.username,
      creatorDisplayName: demo.profile.displayName,
      confirmedAt: match.createdAt,
    });
  }

  if (!z.string().uuid().safeParse(id).success) {
    return apiError("INVALID_RECEIPT_ID", "Invalid receipt ID.", 400);
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("payments")
    .select(
      "id, status, amount_base_units, payment_type, network, transaction_signature, confirmed_at, creator_profiles(username, display_name)"
    )
    .eq("id", id)
    .maybeSingle();

  if (error || !data) {
    return apiError("RECEIPT_NOT_FOUND", "Receipt not found.", 404);
  }

  const creatorInfo = Array.isArray(data.creator_profiles)
    ? data.creator_profiles[0]
    : data.creator_profiles;

  const sig = (data.transaction_signature as string | null) ?? null;
  return apiOk({
    mode: "production",
    id: data.id,
    status: data.status,
    amountBaseUnits: String(data.amount_base_units),
    paymentType: data.payment_type,
    network: data.network,
    transactionSignature: sig,
    explorerUrl: sig ? getExplorerTxUrl(sig, data.network) : null,
    creatorUsername: creatorInfo?.username ?? null,
    creatorDisplayName: creatorInfo?.display_name ?? null,
    confirmedAt: data.confirmed_at,
  });
}
