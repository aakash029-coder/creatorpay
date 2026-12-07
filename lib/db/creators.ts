import { cache } from "react";
import { getPublicEnv } from "@/lib/config/env";
import { createInitialDemoState } from "@/lib/demo/sample-data";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server";
import {
  DEMO_TAKEN_USERNAMES,
  normalizeHandle,
  profileUpdateSchema,
  usernameSchema,
} from "@/lib/validation/schemas";
import type {
  CreatorProfileRow,
  MembershipPlanRow,
  PaymentPageRow,
  PaymentRow,
  PublicCreatorPayload,
  TipOptionRow,
} from "@/lib/db/types";

export async function checkUsernameAvailability(
  rawUsername: string,
  excludeUserId?: string
): Promise<{ available: boolean; normalized?: string; reason?: string }> {
  const parsed = usernameSchema.safeParse(rawUsername);
  if (!parsed.success) {
    return {
      available: false,
      reason: parsed.error.issues[0]?.message ?? "Invalid username.",
    };
  }

  const normalized = parsed.data;
  const env = getPublicEnv();

  if (env.NEXT_PUBLIC_APP_MODE === "demo") {
    const taken = DEMO_TAKEN_USERNAMES.has(normalized);
    return {
      available: !taken,
      normalized,
      ...(taken ? { reason: `@${normalized} is already taken in demo mode.` } : {}),
    };
  }

  // Server-only check across both creator_handles and all creator_profiles (including private/retired);
  // never exposes user IDs, emails, or private profile columns to callers.
  const admin = createSupabaseAdminClient();
  const { data: rpcAvailable, error: rpcErr } = await admin.rpc("is_creator_handle_available", {
    p_handle: normalized,
    p_exclude_user_id: excludeUserId ?? null,
  });

  if (!rpcErr && typeof rpcAvailable === "boolean") {
    return rpcAvailable
      ? { available: true, normalized }
      : { available: false, normalized, reason: `@${normalized} is already taken.` };
  }

  // Forward-compatible fallback when migration 0008 has not been applied yet:
  // still checks both creator_handles and creator_profiles case-insensitively server-side.
  const rpcCode = (rpcErr as { code?: string } | null)?.code ?? "";
  const rpcMsg = (rpcErr as { message?: string } | null)?.message ?? "";
  const isMissingRpc =
    rpcCode === "PGRST202" ||
    rpcCode === "42883" ||
    rpcMsg.includes("is_creator_handle_available");

  if (rpcErr && !isMissingRpc) {
    throw new Error("Could not check username availability.");
  }

  const [handlesRes, profilesRes] = await Promise.all([
    admin.from("creator_handles").select("user_id").ilike("handle", normalized).limit(5),
    admin.from("creator_profiles").select("user_id").ilike("username", normalized).limit(5),
  ]);

  if (handlesRes.error || profilesRes.error) {
    throw new Error("Could not check username availability.");
  }

  const handleTaken = ((handlesRes.data as Array<{ user_id: string | null }> | null) ?? []).some(
    (row) => !excludeUserId || row.user_id !== excludeUserId
  );
  const profileTaken = ((profilesRes.data as Array<{ user_id: string }> | null) ?? []).some(
    (row) => !excludeUserId || row.user_id !== excludeUserId
  );

  if (handleTaken || profileTaken) {
    return { available: false, normalized, reason: `@${normalized} is already taken.` };
  }

  return { available: true, normalized };
}

/**
 * Returns ONLY an explicit allowlist of public creator fields.
 * Never returns email, user_id, role, or private user_settings.
 */
export async function getPublicCreatorByUsername(
  rawUsername: string
): Promise<PublicCreatorPayload | null> {
  const parsedSlug = usernameSchema.safeParse(normalizeHandle(rawUsername));
  if (!parsedSlug.success) {
    return null;
  }

  const username = parsedSlug.data;
  const env = getPublicEnv();

  if (env.NEXT_PUBLIC_APP_MODE === "demo") {
    const demo = createInitialDemoState();
    if (username !== demo.profile.username || !demo.profile.isPublic) {
      return null;
    }

    return {
      username: demo.profile.username,
      displayName: demo.profile.displayName,
      bio: demo.profile.bio,
      category: demo.profile.category,
      avatarUrl: demo.profile.avatarUrl || null,
      coverUrl: demo.profile.coverUrl || null,
      websiteUrl: demo.profile.websiteUrl || null,
      instagramUrl: demo.profile.instagramUrl || null,
      youtubeUrl: demo.profile.youtubeUrl || null,
      xUrl: demo.profile.xUrl || null,
      walletAddress: demo.profile.walletAddress,
      network: env.NEXT_PUBLIC_SOLANA_NETWORK,
      paymentPage: {
        tipsEnabled: demo.tipConfig.tipsEnabled,
        minAmountBaseUnits: demo.tipConfig.minAmountBaseUnits.toString(),
        maxAmountBaseUnits: demo.tipConfig.maxAmountBaseUnits.toString(),
        defaultAmountBaseUnits: demo.tipConfig.defaultAmountBaseUnits.toString(),
        supportMessage: demo.tipConfig.supportMessage,
        showRecentTransactions: demo.tipConfig.showRecentTransactions,
        presets: demo.tipConfig.presets.map((p) => ({
          id: p.id,
          label: p.label,
          amountBaseUnits: p.amountBaseUnits.toString(),
        })),
      },
      membershipPlans: demo.memberships
        .filter((m) => m.isActive)
        .map((m) => ({
          id: m.id,
          name: m.name,
          description: m.description,
          monthlyAmountBaseUnits: m.monthlyAmountBaseUnits.toString(),
          benefits: m.benefits,
          imageUrl: m.imageUrl || null,
        })),
      recentPayments: demo.tipConfig.showRecentTransactions
        ? demo.payments
            .filter((p) => p.status === "confirmed")
            .slice(0, 5)
            .map((p) => ({
              id: p.id,
              supporterWallet: p.supporterWallet,
              amountBaseUnits: p.amountBaseUnits.toString(),
              paymentType: p.paymentType,
              transactionSignature: p.signature,
              network: env.NEXT_PUBLIC_SOLANA_NETWORK,
              note: p.note ?? null,
              confirmedAt: p.createdAt,
            }))
        : [],
    };
  }

  // Production mode: query strictly allowlisted public columns
  const supabase = await createSupabaseServerClient();
  const { data: profile, error: profileErr } = await supabase
    .from("creator_profiles")
    .select(
      "id, username, display_name, bio, category, avatar_url, cover_url, website_url, instagram_url, youtube_url, x_url, is_public"
    )
    .eq("username", username)
    .eq("is_public", true)
    .maybeSingle();

  if (profileErr || !profile) {
    return null;
  }

  const creatorId = profile.id as string;

  const [walletRes, pageRes, plansRes] = await Promise.all([
    supabase
      .from("wallets")
      .select("wallet_address, network")
      .eq("creator_id", creatorId)
      .eq("network", env.NEXT_PUBLIC_SOLANA_NETWORK)
      .eq("is_verified", true)
      .eq("is_primary", true)
      .maybeSingle(),
    supabase
      .from("payment_pages")
      .select(
        "id, tips_enabled, min_amount_base_units, max_amount_base_units, default_amount_base_units, support_message, show_recent_transactions"
      )
      .eq("creator_id", creatorId)
      .maybeSingle(),
    supabase
      .from("membership_plans")
      .select("id, name, description, monthly_amount_base_units, benefits, image_url")
      .eq("creator_id", creatorId)
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
  ]);

  const page = pageRes.data as PaymentPageRow | null;
  let presets: TipOptionRow[] = [];
  if (page?.id) {
    const { data: options } = await supabase
      .from("tip_options")
      .select("id, label, amount_base_units, sort_order")
      .eq("payment_page_id", page.id)
      .eq("is_active", true)
      .order("sort_order", { ascending: true });
    presets = (options as TipOptionRow[] | null) ?? [];
  }

  let recentPayments: PublicCreatorPayload["recentPayments"] = [];
  if (page?.show_recent_transactions) {
    const admin = createSupabaseAdminClient();
    const { data: paid } = await admin
      .from("payments")
      .select(
        "id, supporter_wallet_address, amount_base_units, payment_type, transaction_signature, network, supporter_note, confirmed_at"
      )
      .eq("creator_id", creatorId)
      .eq("status", "confirmed")
      .order("confirmed_at", { ascending: false })
      .limit(5);

    recentPayments = ((paid as Partial<PaymentRow>[] | null) ?? []).map((p) => ({
      id: p.id ?? "",
      supporterWallet: p.supporter_wallet_address ?? null,
      amountBaseUnits: String(p.amount_base_units ?? "0"),
      paymentType: p.payment_type ?? "tip",
      transactionSignature: p.transaction_signature ?? null,
      network: p.network ?? env.NEXT_PUBLIC_SOLANA_NETWORK,
      note: p.supporter_note ?? null,
      confirmedAt: p.confirmed_at ?? null,
    }));
  }

  return {
    username: profile.username as string,
    displayName: profile.display_name as string,
    bio: (profile.bio as string) ?? "",
    category: (profile.category as string) ?? "Creator",
    avatarUrl: (profile.avatar_url as string | null) ?? null,
    coverUrl: (profile.cover_url as string | null) ?? null,
    websiteUrl: (profile.website_url as string | null) ?? null,
    instagramUrl: (profile.instagram_url as string | null) ?? null,
    youtubeUrl: (profile.youtube_url as string | null) ?? null,
    xUrl: (profile.x_url as string | null) ?? null,
    walletAddress: (walletRes.data?.wallet_address as string | null) ?? null,
    network: env.NEXT_PUBLIC_SOLANA_NETWORK,
    paymentPage: {
      tipsEnabled: page?.tips_enabled ?? true,
      minAmountBaseUnits: String(page?.min_amount_base_units ?? "1000000"),
      maxAmountBaseUnits: String(page?.max_amount_base_units ?? "1000000000"),
      defaultAmountBaseUnits: String(page?.default_amount_base_units ?? "5000000"),
      supportMessage:
        page?.support_message ?? "Thank you for supporting my work with USDC on Solana.",
      showRecentTransactions: page?.show_recent_transactions ?? true,
      presets: presets.map((o) => ({
        id: o.id,
        label: o.label ?? "Tip",
        amountBaseUnits: String(o.amount_base_units),
      })),
    },
    membershipPlans: ((plansRes.data as MembershipPlanRow[] | null) ?? []).map((m) => ({
      id: m.id,
      name: m.name,
      description: m.description,
      monthlyAmountBaseUnits: String(m.monthly_amount_base_units),
      benefits: Array.isArray(m.benefits) ? m.benefits : [],
      imageUrl: m.image_url,
    })),
    recentPayments,
  };
}

export const getOwnCreatorProfile = cache(
  async (userId: string): Promise<CreatorProfileRow | null> => {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("creator_profiles")
      .select(
        "id, user_id, username, display_name, bio, category, avatar_url, cover_url, website_url, instagram_url, youtube_url, x_url, is_public, created_at, updated_at"
      )
      .eq("user_id", userId)
      .maybeSingle();

    if (error) {
      throw new Error("Could not load creator profile.");
    }
    return data as CreatorProfileRow | null;
  }
);

export async function upsertOwnCreatorProfile(
  userId: string,
  payload: unknown
): Promise<CreatorProfileRow> {
  const parsed = profileUpdateSchema.safeParse(payload);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid profile input.");
  }

  const supabase = await createSupabaseServerClient();
  const existing = await getOwnCreatorProfile(userId);

  if (!existing) {
    throw new Error("Creator profile not provisioned yet. Please contact support.");
  }

  // Permanent Creator Handle is immutable and strictly preserved on updates.
  const updateValues = {
    display_name: parsed.data.displayName,
    bio: parsed.data.bio,
    category: parsed.data.category,
    avatar_url: parsed.data.avatarUrl || null,
    cover_url: parsed.data.coverUrl || null,
    website_url: parsed.data.websiteUrl || null,
    instagram_url: parsed.data.instagramUrl || null,
    youtube_url: parsed.data.youtubeUrl || null,
    x_url: parsed.data.xUrl || null,
    is_public: parsed.data.isPublic,
  };

  const { data, error } = await supabase
    .from("creator_profiles")
    .update(updateValues)
    .eq("id", existing.id)
    .eq("user_id", userId)
    .select()
    .single();

  if (error || !data) {
    throw new Error("Failed to update creator profile.");
  }
  return data as CreatorProfileRow;
}
