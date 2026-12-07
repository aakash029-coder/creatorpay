import type { PaymentStatus } from "@/components/shared/payment-status-badge";
import type { SolanaNetwork } from "@/lib/config/env";
import { sumBaseUnits } from "@/lib/money/usdc";

export interface CreatorProfileRow {
  id: string;
  user_id: string;
  username: string;
  display_name: string;
  bio: string;
  category: string;
  avatar_url: string | null;
  cover_url: string | null;
  website_url: string | null;
  instagram_url: string | null;
  youtube_url: string | null;
  x_url: string | null;
  is_public: boolean;
  created_at: string;
  updated_at: string;
}

export interface PaymentPageRow {
  id: string;
  creator_id: string;
  tips_enabled: boolean;
  min_amount_base_units: number | string;
  max_amount_base_units: number | string;
  default_amount_base_units: number | string;
  support_message: string;
  show_recent_transactions: boolean;
}

export interface TipOptionRow {
  id: string;
  payment_page_id: string;
  label: string | null;
  amount_base_units: number | string;
  sort_order: number;
  is_active: boolean;
}

export interface MembershipPlanRow {
  id: string;
  creator_id: string;
  name: string;
  description: string;
  monthly_amount_base_units: number | string;
  benefits: string[];
  image_url: string | null;
  is_active: boolean;
  sort_order: number;
}

export interface PaymentRow {
  id: string;
  creator_id: string;
  membership_plan_id: string | null;
  supporter_wallet_address: string | null;
  creator_wallet_address: string;
  token_mint_address: string;
  amount_base_units: number | string;
  token_decimals: number;
  transaction_signature: string | null;
  network: SolanaNetwork;
  payment_type: "tip" | "membership";
  status: PaymentStatus;
  supporter_note: string | null;
  failure_reason: string | null;
  confirmed_at: string | null;
  created_at: string;
}

export interface NotificationRow {
  id: string;
  user_id: string;
  payment_id: string | null;
  type: string;
  title: string;
  message: string;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
}

/**
 * Strict allowlisted public projection returned by /api/public/creators/[username].
 * Never includes user_id, email, role, or private user_settings.
 */
export interface PublicCreatorPayload {
  username: string;
  displayName: string;
  bio: string;
  category: string;
  avatarUrl: string | null;
  coverUrl: string | null;
  websiteUrl: string | null;
  instagramUrl: string | null;
  youtubeUrl: string | null;
  xUrl: string | null;
  walletAddress: string | null;
  network: SolanaNetwork;
  paymentPage: {
    tipsEnabled: boolean;
    minAmountBaseUnits: string;
    maxAmountBaseUnits: string;
    defaultAmountBaseUnits: string;
    supportMessage: string;
    showRecentTransactions: boolean;
    presets: Array<{
      id: string;
      label: string;
      amountBaseUnits: string;
    }>;
  };
  membershipPlans: Array<{
    id: string;
    name: string;
    description: string;
    monthlyAmountBaseUnits: string;
    benefits: string[];
    imageUrl: string | null;
  }>;
  recentPayments: Array<{
    id: string;
    supporterWallet: string | null;
    amountBaseUnits: string;
    paymentType: "tip" | "membership";
    transactionSignature: string | null;
    network: SolanaNetwork;
    note: string | null;
    confirmedAt: string | null;
  }>;
}

export interface DashboardMetrics {
  totalVerifiedCount: number;
  totalVerifiedBaseUnits: bigint;
  totalTipsBaseUnits: bigint;
  totalMembershipsBaseUnits: bigint;
  uniqueSupporters: number;
}

/**
 * Aggregates creator metrics strictly from confirmed payments with duplicate-signature defense
 * and exact BigInt base-unit arithmetic.
 */
export function computeVerifiedDashboardMetrics(
  payments: Array<
    Pick<
      PaymentRow,
      "amount_base_units" | "payment_type" | "status" | "supporter_wallet_address" | "network" | "transaction_signature"
    >
  >
): DashboardMetrics {
  const seenSignatures = new Set<string>();
  const confirmed: typeof payments = [];

  for (const row of payments) {
    if (row.status !== "confirmed" || !row.transaction_signature) {
      continue;
    }
    const sigKey = `${row.network}:${row.transaction_signature}`;
    if (seenSignatures.has(sigKey)) {
      continue;
    }
    seenSignatures.add(sigKey);
    confirmed.push(row);
  }

  const totalVerifiedBaseUnits = sumBaseUnits(
    confirmed.map((p) => BigInt(p.amount_base_units))
  );
  const totalTipsBaseUnits = sumBaseUnits(
    confirmed
      .filter((p) => p.payment_type === "tip")
      .map((p) => BigInt(p.amount_base_units))
  );
  const totalMembershipsBaseUnits = sumBaseUnits(
    confirmed
      .filter((p) => p.payment_type === "membership")
      .map((p) => BigInt(p.amount_base_units))
  );

  const uniqueSupporters = new Set(
    confirmed
      .map((p) => p.supporter_wallet_address)
      .filter((addr): addr is string => Boolean(addr))
  ).size;

  return {
    totalVerifiedCount: confirmed.length,
    totalVerifiedBaseUnits,
    totalTipsBaseUnits,
    totalMembershipsBaseUnits,
    uniqueSupporters,
  };
}
