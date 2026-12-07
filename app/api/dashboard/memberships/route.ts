import { z } from "zod";
import { apiError, apiOk } from "@/lib/api/response";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { getPublicEnv } from "@/lib/config/env";
import { getOwnCreatorProfile } from "@/lib/db/creators";
import { createInitialDemoState } from "@/lib/demo/sample-data";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { membershipTierSchema } from "@/lib/validation/schemas";

const createPlanBodySchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().min(5).max(280),
  monthlyAmountBaseUnits: z.string().regex(/^\d+$/),
  benefits: z.array(z.string().trim().min(1).max(120)).min(1).max(8),
  imageUrl: z.string().optional().default(""),
  isActive: z.boolean().default(true),
});

export async function GET() {
  const env = getPublicEnv();
  if (env.NEXT_PUBLIC_APP_MODE === "demo") {
    const demo = createInitialDemoState();
    return apiOk({
      mode: "demo",
      plans: demo.memberships.map((m) => ({
        ...m,
        monthlyAmountBaseUnits: m.monthlyAmountBaseUnits.toString(),
      })),
      supporterMemberships: demo.supporterMemberships.map((s) => ({
        ...s,
        monthlyAmountBaseUnits: s.monthlyAmountBaseUnits.toString(),
      })),
    });
  }

  const user = await getAuthenticatedUser();
  if (!user) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }

  const profile = await getOwnCreatorProfile(user.id);
  if (!profile) {
    return apiOk({
      mode: "production",
      profileRequired: true,
      plans: [],
      supporterMemberships: [],
    });
  }

  const supabase = await createSupabaseServerClient();
  const [plansRes, supportersRes] = await Promise.all([
    supabase
      .from("membership_plans")
      .select("id, name, description, monthly_amount_base_units, benefits, image_url, is_active, sort_order")
      .eq("creator_id", profile.id)
      .order("sort_order", { ascending: true }),
    supabase
      .from("supporter_memberships")
      .select(
        "id, membership_plan_id, supporter_wallet_address, last_payment_at, suggested_renewal_at, status, cancelled_at, membership_plans(name, monthly_amount_base_units)"
      )
      .eq("creator_id", profile.id)
      .order("last_payment_at", { ascending: false })
      .limit(100),
  ]);

  if (plansRes.error) {
    return apiError("LOAD_FAILED", "Could not load membership tiers.", 500);
  }

  const supporterMemberships = (supportersRes.data ?? []).map((row) => {
    const plan = Array.isArray(row.membership_plans)
      ? row.membership_plans[0]
      : row.membership_plans;
    return {
      id: row.id as string,
      membershipPlanId: row.membership_plan_id as string,
      tierName: (plan?.name as string | undefined) ?? "Supporter Tier",
      monthlyAmountBaseUnits: String(plan?.monthly_amount_base_units ?? "0"),
      supporterWallet: row.supporter_wallet_address as string,
      lastPaymentAt: row.last_payment_at as string,
      suggestedRenewalAt: row.suggested_renewal_at as string,
      status: row.status as "active" | "due_for_renewal" | "cancelled",
      cancelledAt: (row.cancelled_at as string | null) ?? null,
    };
  });

  return apiOk({
    mode: "production",
    plans: plansRes.data ?? [],
    supporterMemberships,
  });
}

export async function POST(request: Request) {
  const env = getPublicEnv();
  if (env.NEXT_PUBLIC_APP_MODE === "demo") {
    return apiError("DEMO_READ_ONLY_API", "Demo memberships are stored locally.", 400);
  }

  const user = await getAuthenticatedUser();
  if (!user) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }

  const profile = await getOwnCreatorProfile(user.id);
  if (!profile) {
    return apiOk({ mode: "production", profileRequired: true, plans: [] });
  }

  try {
    const body: unknown = await request.json();
    const raw = createPlanBodySchema.safeParse(body);
    if (!raw.success) {
      return apiError(
        "INVALID_MEMBERSHIP",
        raw.error.issues[0]?.message ?? "Invalid membership payload.",
        400
      );
    }

    const validated = membershipTierSchema.safeParse({
      ...raw.data,
      monthlyAmountBaseUnits: BigInt(raw.data.monthlyAmountBaseUnits),
    });
    if (!validated.success) {
      return apiError(
        "INVALID_MEMBERSHIP",
        validated.error.issues[0]?.message ?? "Invalid membership values.",
        400
      );
    }

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("membership_plans")
      .insert({
        creator_id: profile.id,
        name: validated.data.name,
        description: validated.data.description,
        monthly_amount_base_units: validated.data.monthlyAmountBaseUnits.toString(),
        benefits: validated.data.benefits,
        image_url: validated.data.imageUrl || null,
        is_active: validated.data.isActive,
      })
      .select()
      .single();

    if (error || !data) {
      return apiError("CREATE_FAILED", "Could not create membership tier.", 500);
    }

    return apiOk({ plan: data }, 201);
  } catch {
    return apiError("CREATE_FAILED", "Invalid membership request.", 400);
  }
}
