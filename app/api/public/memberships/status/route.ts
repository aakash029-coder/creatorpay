import { apiError, apiOk } from "@/lib/api/response";
import { getPublicEnv } from "@/lib/config/env";
import { createInitialDemoState } from "@/lib/demo/sample-data";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { solanaAddressSchema, usernameSchema } from "@/lib/validation/schemas";

export async function GET(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`membership-status:${ip}`, {
    maxRequests: 40,
    windowMs: 60_000,
  });

  if (!limit.allowed) {
    return apiError("RATE_LIMITED", "Too many membership status lookups.", 429, undefined, {
      "Retry-After": String(limit.retryAfterSeconds),
    });
  }

  const url = new URL(request.url);
  const parsedUser = usernameSchema.safeParse(url.searchParams.get("creatorUsername") ?? "");
  const parsedWallet = solanaAddressSchema.safeParse(
    url.searchParams.get("supporterWallet") ?? ""
  );

  if (!parsedUser.success || !parsedWallet.success) {
    return apiError("INVALID_QUERY", "Valid creatorUsername and supporterWallet are required.", 400);
  }

  const env = getPublicEnv();
  if (env.NEXT_PUBLIC_APP_MODE === "demo") {
    const demo = createInitialDemoState();
    const matches =
      parsedUser.data === demo.profile.username
        ? demo.supporterMemberships.filter(
            (m) => m.supporterWallet === parsedWallet.data
          )
        : [];
    return apiOk({
      mode: "demo",
      memberships: matches.map((m) => ({
        id: m.id,
        tierName: m.tierName,
        monthlyAmountBaseUnits: m.monthlyAmountBaseUnits.toString(),
        lastPaymentAt: m.lastPaymentAt,
        suggestedRenewalAt: m.suggestedRenewalAt,
        status: m.status,
        manualRenewalOnly: true,
      })),
    });
  }

  const admin = createSupabaseAdminClient();
  const { data: creator } = await admin
    .from("creator_profiles")
    .select("id")
    .eq("username", parsedUser.data)
    .eq("is_public", true)
    .maybeSingle();

  if (!creator) {
    return apiError("CREATOR_NOT_FOUND", "Creator not found.", 404);
  }

  const { data: rows, error } = await admin
    .from("supporter_memberships")
    .select(
      "id, membership_plan_id, last_payment_at, suggested_renewal_at, status, membership_plans(name, monthly_amount_base_units)"
    )
    .eq("creator_id", creator.id)
    .eq("supporter_wallet_address", parsedWallet.data);

  if (error) {
    return apiError("STATUS_LOAD_FAILED", "Could not load membership status.", 500);
  }

  return apiOk({
    mode: "production",
    memberships: (rows ?? []).map((row) => {
      const plan = Array.isArray(row.membership_plans)
        ? row.membership_plans[0]
        : row.membership_plans;
      return {
        id: row.id,
        membershipPlanId: row.membership_plan_id,
        tierName: plan?.name ?? "Supporter Tier",
        monthlyAmountBaseUnits: String(plan?.monthly_amount_base_units ?? "0"),
        lastPaymentAt: row.last_payment_at,
        suggestedRenewalAt: row.suggested_renewal_at,
        status: row.status,
        manualRenewalOnly: true,
      };
    }),
  });
}
