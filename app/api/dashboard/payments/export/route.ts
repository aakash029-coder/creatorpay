import { NextResponse } from "next/server";
import { apiError } from "@/lib/api/response";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { getPublicEnv } from "@/lib/config/env";
import { getOwnCreatorProfile } from "@/lib/db/creators";
import { formatPaymentsCsv, listAllCreatorPayments } from "@/lib/db/payments";
import { createInitialDemoState } from "@/lib/demo/sample-data";

export async function GET(request: Request) {
  const env = getPublicEnv();
  const url = new URL(request.url);
  const from = url.searchParams.get("from") || undefined;
  const to = url.searchParams.get("to") || undefined;

  if (env.NEXT_PUBLIC_APP_MODE === "demo") {
    const demo = createInitialDemoState();
    const csv = formatPaymentsCsv(
      demo.payments.map((p) => ({
        id: p.id,
        creator_id: "demo",
        membership_plan_id: null,
        supporter_wallet_address: p.supporterWallet,
        creator_wallet_address: demo.profile.walletAddress,
        token_mint_address: "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU",
        amount_base_units: p.amountBaseUnits.toString(),
        token_decimals: 6,
        transaction_signature: p.signature,
        network: "solana:devnet",
        payment_type: p.paymentType,
        status: p.status,
        supporter_note: p.note ?? null,
        failure_reason: null,
        confirmed_at: p.createdAt,
        created_at: p.createdAt,
      }))
    );

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="creatorpay-demo-payments.csv"`,
      },
    });
  }

  const user = await getAuthenticatedUser();
  if (!user) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }

  const profile = await getOwnCreatorProfile(user.id);
  if (!profile) {
    return apiError("PROFILE_REQUIRED", "Create your creator profile first.", 404);
  }

  const { payments, truncated, maxRows } = await listAllCreatorPayments(profile.id, {
    status: "confirmed",
    from,
    to,
  });

  const csv = formatPaymentsCsv(payments);
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="creatorpay-${profile.username}-payments.csv"`,
      "X-CreatorPay-Row-Limit": String(maxRows),
      "X-CreatorPay-Truncated": truncated ? "true" : "false",
    },
  });
}
