import { z } from "zod";
import { apiError, apiOk } from "@/lib/api/response";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { getPublicEnv } from "@/lib/config/env";
import { getOwnCreatorProfile } from "@/lib/db/creators";
import { createInitialDemoState } from "@/lib/demo/sample-data";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { tipConfigSchema } from "@/lib/validation/schemas";

const paymentPagePayloadSchema = z.object({
  tipsEnabled: z.boolean(),
  minAmountBaseUnits: z.string().regex(/^\d+$/),
  maxAmountBaseUnits: z.string().regex(/^\d+$/),
  defaultAmountBaseUnits: z.string().regex(/^\d+$/),
  supportMessage: z.string().trim().max(280),
  showRecentTransactions: z.boolean(),
  presets: z
    .array(
      z.object({
        id: z.string().min(1),
        label: z.string().trim().min(1).max(30),
        amountBaseUnits: z.string().regex(/^\d+$/),
      })
    )
    .min(1)
    .max(6),
});

export async function GET() {
  const env = getPublicEnv();
  if (env.NEXT_PUBLIC_APP_MODE === "demo") {
    const demo = createInitialDemoState().tipConfig;
    return apiOk({
      mode: "demo",
      paymentPage: {
        tipsEnabled: demo.tipsEnabled,
        minAmountBaseUnits: demo.minAmountBaseUnits.toString(),
        maxAmountBaseUnits: demo.maxAmountBaseUnits.toString(),
        defaultAmountBaseUnits: demo.defaultAmountBaseUnits.toString(),
        supportMessage: demo.supportMessage,
        showRecentTransactions: demo.showRecentTransactions,
        presets: demo.presets.map((p) => ({
          id: p.id,
          label: p.label,
          amountBaseUnits: p.amountBaseUnits.toString(),
        })),
      },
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
      paymentPage: null,
      presets: [],
    });
  }

  const supabase = await createSupabaseServerClient();
  const { data: page } = await supabase
    .from("payment_pages")
    .select(
      "id, tips_enabled, min_amount_base_units, max_amount_base_units, default_amount_base_units, support_message, show_recent_transactions"
    )
    .eq("creator_id", profile.id)
    .maybeSingle();

  const { data: presets } = page?.id
    ? await supabase
        .from("tip_options")
        .select("id, label, amount_base_units, sort_order")
        .eq("payment_page_id", page.id)
        .eq("is_active", true)
        .order("sort_order", { ascending: true })
    : { data: [] };

  return apiOk({ mode: "production", paymentPage: page, presets: presets ?? [] });
}

export async function PUT(request: Request) {
  const env = getPublicEnv();
  if (env.NEXT_PUBLIC_APP_MODE === "demo") {
    return apiError("DEMO_READ_ONLY_API", "Demo tip settings are stored locally.", 400);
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
      paymentPage: null,
      presets: [],
    });
  }

  try {
    const body: unknown = await request.json();
    const raw = paymentPagePayloadSchema.safeParse(body);
    if (!raw.success) {
      return apiError(
        "INVALID_TIP_CONFIG",
        raw.error.issues[0]?.message ?? "Invalid tip settings.",
        400
      );
    }

    const validated = tipConfigSchema.safeParse({
      tipsEnabled: raw.data.tipsEnabled,
      minAmountBaseUnits: BigInt(raw.data.minAmountBaseUnits),
      maxAmountBaseUnits: BigInt(raw.data.maxAmountBaseUnits),
      defaultAmountBaseUnits: BigInt(raw.data.defaultAmountBaseUnits),
      supportMessage: raw.data.supportMessage,
      showRecentTransactions: raw.data.showRecentTransactions,
      presets: raw.data.presets.map((p) => ({
        id: p.id,
        label: p.label,
        amountBaseUnits: BigInt(p.amountBaseUnits),
      })),
    });

    if (!validated.success) {
      return apiError(
        "INVALID_TIP_CONFIG",
        validated.error.issues[0]?.message ?? "Tip limits are invalid.",
        400
      );
    }

    const supabase = await createSupabaseServerClient();
    const { data: upsertedPage, error: pageErr } = await supabase
      .from("payment_pages")
      .upsert(
        {
          creator_id: profile.id,
          tips_enabled: validated.data.tipsEnabled,
          min_amount_base_units: validated.data.minAmountBaseUnits.toString(),
          max_amount_base_units: validated.data.maxAmountBaseUnits.toString(),
          default_amount_base_units: validated.data.defaultAmountBaseUnits.toString(),
          support_message: validated.data.supportMessage,
          show_recent_transactions: validated.data.showRecentTransactions,
        },
        { onConflict: "creator_id" }
      )
      .select("id")
      .single();

    if (pageErr || !upsertedPage) {
      return apiError("SAVE_FAILED", "Could not save tip configuration.", 500);
    }

    await supabase.from("tip_options").delete().eq("payment_page_id", upsertedPage.id);
    await supabase.from("tip_options").insert(
      validated.data.presets.map((preset, index) => ({
        payment_page_id: upsertedPage.id,
        label: preset.label,
        amount_base_units: preset.amountBaseUnits.toString(),
        sort_order: index,
        is_active: true,
      }))
    );

    return apiOk({ saved: true });
  } catch {
    return apiError("SAVE_FAILED", "Could not save tip configuration.", 400);
  }
}
