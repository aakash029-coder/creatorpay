import { z } from "zod";
import { getPublicEnv } from "@/lib/config/env";
import { OFFICIAL_USDC_MINTS, formatUsdcFromBaseUnits } from "@/lib/money/usdc";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server";
import { solanaAddressSchema, usernameSchema } from "@/lib/validation/schemas";
import { computeVerifiedDashboardMetrics, type DashboardMetrics, type PaymentRow } from "@/lib/db/types";

export const createPaymentIntentSchema = z.object({
  creatorUsername: usernameSchema,
  paymentType: z.enum(["tip", "membership"]),
  amountBaseUnits: z
    .string()
    .regex(/^\d+$/, "Amount must be a positive integer string in USDC base units."),
  membershipPlanId: z.string().uuid().optional(),
  supporterWallet: solanaAddressSchema.optional(),
  note: z.string().trim().max(280, "Note must be 280 characters or fewer.").optional(),
});

export interface CreatedPaymentIntent {
  intentId: string;
  creatorUsername: string;
  destinationWallet: string;
  usdcMint: string;
  decimals: 6;
  amountBaseUnits: string;
  network: "solana:devnet" | "solana:mainnet";
  status: "pending";
}

export async function createPaymentIntent(rawInput: unknown): Promise<CreatedPaymentIntent> {
  const parsed = createPaymentIntentSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid payment intent request.");
  }

  const env = getPublicEnv();
  if (env.NEXT_PUBLIC_APP_MODE === "demo") {
    throw new Error("Payment intents against the database are disabled in Demo Mode.");
  }

  const network = env.NEXT_PUBLIC_SOLANA_NETWORK;
  const usdcMint = OFFICIAL_USDC_MINTS[network];
  const admin = createSupabaseAdminClient();

  // 1. Resolve creator strictly on the server
  const { data: creator, error: creatorErr } = await admin
    .from("creator_profiles")
    .select("id, username, is_public")
    .eq("username", parsed.data.creatorUsername)
    .eq("is_public", true)
    .maybeSingle();

  if (creatorErr || !creator) {
    throw new Error("Creator payment page is unavailable.");
  }

  const creatorId = creator.id as string;

  // 2. Resolve server-verified primary destination wallet
  const { data: wallet, error: walletErr } = await admin
    .from("wallets")
    .select("wallet_address")
    .eq("creator_id", creatorId)
    .eq("network", network)
    .eq("is_verified", true)
    .eq("is_primary", true)
    .maybeSingle();

  if (walletErr || !wallet?.wallet_address) {
    throw new Error("Creator has not verified a payout wallet for this network yet.");
  }

  let validatedAmount = BigInt(parsed.data.amountBaseUnits);
  if (validatedAmount <= 0n) {
    throw new Error("Payment amount must be greater than 0 USDC.");
  }

  // 3. Enforce server-side tip bounds or membership plan amount
  if (parsed.data.paymentType === "tip") {
    const { data: page } = await admin
      .from("payment_pages")
      .select("tips_enabled, min_amount_base_units, max_amount_base_units")
      .eq("creator_id", creatorId)
      .maybeSingle();

    if (page && !page.tips_enabled) {
      throw new Error("Tips are currently disabled by this creator.");
    }

    const min = BigInt(page?.min_amount_base_units ?? "1000000");
    const max = BigInt(page?.max_amount_base_units ?? "1000000000");
    if (validatedAmount < min || validatedAmount > max) {
      throw new Error("Tip amount is outside the creator's allowed USDC range.");
    }
  } else {
    if (!parsed.data.membershipPlanId) {
      throw new Error("A valid membership plan ID is required.");
    }
    const { data: plan, error: planErr } = await admin
      .from("membership_plans")
      .select("id, monthly_amount_base_units, is_active")
      .eq("id", parsed.data.membershipPlanId)
      .eq("creator_id", creatorId)
      .eq("is_active", true)
      .maybeSingle();

    if (planErr || !plan) {
      throw new Error("Selected membership plan is unavailable.");
    }
    // Always enforce the server-configured plan price
    validatedAmount = BigInt(plan.monthly_amount_base_units);
  }

  // 4. Insert pending intent via server-only admin client (RLS blocks browser inserts)
  const { data: inserted, error: insertErr } = await admin
    .from("payments")
    .insert({
      creator_id: creatorId,
      membership_plan_id:
        parsed.data.paymentType === "membership" ? parsed.data.membershipPlanId : null,
      supporter_wallet_address: parsed.data.supporterWallet ?? null,
      creator_wallet_address: wallet.wallet_address,
      token_mint_address: usdcMint,
      amount_base_units: validatedAmount.toString(),
      token_decimals: 6,
      network,
      payment_type: parsed.data.paymentType,
      status: "pending",
      supporter_note: parsed.data.note || null,
    })
    .select("id")
    .single();

  if (insertErr || !inserted?.id) {
    throw new Error("Could not initialize payment intent.");
  }

  await admin.from("payment_events").insert({
    payment_id: inserted.id,
    previous_status: null,
    new_status: "pending",
    event_source: "api_payments_intent",
    metadata: {
      network,
      payment_type: parsed.data.paymentType,
    },
  });

  return {
    intentId: inserted.id as string,
    creatorUsername: creator.username as string,
    destinationWallet: wallet.wallet_address as string,
    usdcMint,
    decimals: 6,
    amountBaseUnits: validatedAmount.toString(),
    network,
    status: "pending",
  };
}

export interface PaymentHistoryQuery {
  status?: string;
  paymentType?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export async function getCreatorPaymentsAndMetrics(
  creatorId: string,
  query: PaymentHistoryQuery = {}
): Promise<{
  metrics: DashboardMetrics;
  payments: PaymentRow[];
  totalCount: number;
  page: number;
  limit: number;
}> {
  const supabase = await createSupabaseServerClient();
  const page = Math.max(1, query.page ?? 1);
  const limit = Math.min(50, Math.max(1, query.limit ?? 20));
  const offset = (page - 1) * limit;

  // Fetch confirmed rows for verified metrics (never count pending/failed/rejected)
  const { data: confirmedRows, error: metricsErr } = await supabase
    .from("payments")
    .select("amount_base_units, payment_type, status, supporter_wallet_address, network, transaction_signature")
    .eq("creator_id", creatorId)
    .eq("status", "confirmed");

  if (metricsErr) {
    throw new Error("Could not compute verified earnings.");
  }

  const metrics = computeVerifiedDashboardMetrics(
    (confirmedRows as PaymentRow[] | null) ?? []
  );

  let builder = supabase
    .from("payments")
    .select(
      "id, creator_id, membership_plan_id, supporter_wallet_address, creator_wallet_address, token_mint_address, amount_base_units, token_decimals, transaction_signature, network, payment_type, status, supporter_note, failure_reason, confirmed_at, created_at",
      { count: "exact" }
    )
    .eq("creator_id", creatorId)
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (query.status) builder = builder.eq("status", query.status);
  if (query.paymentType) builder = builder.eq("payment_type", query.paymentType);
  if (query.from) builder = builder.gte("created_at", query.from);
  if (query.to) builder = builder.lte("created_at", query.to);

  const { data: rows, count, error: listErr } = await builder;
  if (listErr) {
    throw new Error("Could not load payment history.");
  }

  return {
    metrics,
    payments: (rows as PaymentRow[] | null) ?? [],
    totalCount: count ?? 0,
    page,
    limit,
  };
}

export const ANALYTICS_BATCH_SIZE = 200;
export const ANALYTICS_MAX_ROWS = 10_000;

export interface AllCreatorPaymentsResult {
  payments: PaymentRow[];
  truncated: boolean;
  maxRows: number;
}

/**
 * Fetches matching payments in 200-row batches up to ANALYTICS_MAX_ROWS (10,000) and flags
 * whether additional older rows exist beyond the per-request ceiling.
 */
export async function listAllCreatorPayments(
  creatorId: string,
  filters: Omit<PaymentHistoryQuery, "page" | "limit"> & { maxRows?: number } = {}
): Promise<AllCreatorPaymentsResult> {
  const supabase = await createSupabaseServerClient();
  const maxRows = Math.max(1, filters.maxRows ?? ANALYTICS_MAX_ROWS);
  const collected: PaymentRow[] = [];
  let reachedFullBatchesToCap = false;

  const buildFilteredQuery = (fromIdx: number, toIdx: number) => {
    let builder = supabase
      .from("payments")
      .select(
        "id, creator_id, membership_plan_id, supporter_wallet_address, creator_wallet_address, token_mint_address, amount_base_units, token_decimals, transaction_signature, network, payment_type, status, supporter_note, failure_reason, confirmed_at, created_at"
      )
      .eq("creator_id", creatorId)
      .order("created_at", { ascending: false })
      .range(fromIdx, toIdx);

    if (filters.status) builder = builder.eq("status", filters.status);
    if (filters.paymentType) builder = builder.eq("payment_type", filters.paymentType);
    if (filters.from) builder = builder.gte("created_at", filters.from);
    if (filters.to) builder = builder.lte("created_at", filters.to);
    return builder;
  };

  for (let offset = 0; offset < maxRows; offset += ANALYTICS_BATCH_SIZE) {
    const end = Math.min(offset + ANALYTICS_BATCH_SIZE - 1, maxRows - 1);
    const expectedCount = end - offset + 1;
    const { data, error } = await buildFilteredQuery(offset, end);
    if (error) {
      throw new Error("Could not load creator payments.");
    }

    const batch = (data as PaymentRow[] | null) ?? [];
    collected.push(...batch);
    if (batch.length < expectedCount) {
      reachedFullBatchesToCap = false;
      break;
    }
    if (collected.length >= maxRows) {
      reachedFullBatchesToCap = true;
      break;
    }
  }

  let truncated = false;
  if (reachedFullBatchesToCap) {
    const { data: probeData, error: probeError } = await buildFilteredQuery(maxRows, maxRows);
    if (probeError) {
      throw new Error("Could not verify creator payment record limits.");
    }
    truncated = ((probeData as PaymentRow[] | null) ?? []).length > 0;
  }

  return {
    payments: collected,
    truncated,
    maxRows,
  };
}

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * Formats confirmed payments into CSV with formula-injection protection and exact USDC decimals.
 */
export function formatPaymentsCsv(payments: PaymentRow[]): string {
  const header = [
    "payment_id",
    "confirmed_at_utc",
    "type",
    "amount_usdc",
    "amount_base_units",
    "network",
    "supporter_wallet",
    "transaction_signature",
    "note",
  ].join(",");

  const lines = payments
    .filter((p) => p.status === "confirmed")
    .map((p) =>
      [
        p.id,
        p.confirmed_at ?? p.created_at,
        p.payment_type,
        formatUsdcFromBaseUnits(BigInt(p.amount_base_units), { minimumFractionDigits: 2 }),
        String(p.amount_base_units),
        p.network,
        p.supporter_wallet_address ?? "",
        p.transaction_signature ?? "",
        p.supporter_note ?? "",
      ]
        .map((cell) => escapeCsvCell(cell))
        .join(",")
    );

  return [header, ...lines].join("\n");
}
