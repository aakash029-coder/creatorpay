import type { PaymentStatus } from "@/components/shared/payment-status-badge";
import { sumBaseUnits } from "@/lib/money/usdc";

export interface AnalyticsPaymentInput {
  id: string;
  amountBaseUnits: bigint;
  paymentType: "tip" | "membership";
  status: PaymentStatus;
  supporterWallet: string | null;
  createdAt: string;
}

export interface PeriodBucket {
  label: string;
  amountBaseUnits: bigint;
  count: number;
}

export interface CreatorAnalyticsSummary {
  totalVerifiedBaseUnits: bigint;
  totalConfirmedCount: number;
  uniqueSupporters: number;
  averageTipBaseUnits: bigint;
  tipTotalBaseUnits: bigint;
  tipCount: number;
  membershipTotalBaseUnits: bigint;
  membershipCount: number;
  tipSharePercent: number;
  membershipSharePercent: number;
  pendingOrSubmittedCount: number;
  failedOrRejectedCount: number;
  dailySeries: PeriodBucket[];
  weeklySeries: PeriodBucket[];
  monthlySeries: PeriodBucket[];
}

export type AnalyticsDateFilter = "7d" | "30d" | "all";

export function filterPaymentsByRange<T extends { createdAt: string }>(
  items: T[],
  range: AnalyticsDateFilter,
  referenceNowMs = Date.now()
): T[] {
  if (range === "all") return items;
  const days = range === "7d" ? 7 : 30;
  const cutoff = referenceNowMs - days * 86_400_000;
  return items.filter((item) => {
    const ts = Date.parse(item.createdAt);
    return Number.isFinite(ts) && ts >= cutoff;
  });
}

function getIsoWeekLabel(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "Unknown";
  const utc = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((utc.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

function groupConfirmedByKey(
  confirmed: AnalyticsPaymentInput[],
  keyFn: (isoDate: string) => string
): PeriodBucket[] {
  const map = new Map<string, { amountBaseUnits: bigint; count: number }>();
  for (const item of confirmed) {
    const key = keyFn(item.createdAt);
    const existing = map.get(key) ?? { amountBaseUnits: 0n, count: 0 };
    map.set(key, {
      amountBaseUnits: existing.amountBaseUnits + item.amountBaseUnits,
      count: existing.count + 1,
    });
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([label, stats]) => ({ label, ...stats }));
}

/**
 * Computes creator analytics strictly from verified (confirmed) payments using BigInt base units.
 * Pending, submitted, failed, and rejected attempts are excluded from earnings totals.
 */
export function computeCreatorAnalytics(
  payments: AnalyticsPaymentInput[]
): CreatorAnalyticsSummary {
  const confirmed = payments.filter((p) => p.status === "confirmed");
  const tips = confirmed.filter((p) => p.paymentType === "tip");
  const memberships = confirmed.filter((p) => p.paymentType === "membership");

  const totalVerifiedBaseUnits = sumBaseUnits(confirmed.map((p) => p.amountBaseUnits));
  const tipTotalBaseUnits = sumBaseUnits(tips.map((p) => p.amountBaseUnits));
  const membershipTotalBaseUnits = sumBaseUnits(memberships.map((p) => p.amountBaseUnits));

  const averageTipBaseUnits =
    tips.length > 0 ? tipTotalBaseUnits / BigInt(tips.length) : 0n;

  const uniqueSupporters = new Set(
    confirmed.map((p) => p.supporterWallet).filter((w): w is string => Boolean(w))
  ).size;

  const tipSharePercent =
    totalVerifiedBaseUnits > 0n
      ? Number((tipTotalBaseUnits * 100n) / totalVerifiedBaseUnits)
      : 0;
  const membershipSharePercent =
    totalVerifiedBaseUnits > 0n ? 100 - tipSharePercent : 0;

  const pendingOrSubmittedCount = payments.filter(
    (p) => p.status === "pending" || p.status === "submitted"
  ).length;
  const failedOrRejectedCount = payments.filter(
    (p) => p.status === "failed" || p.status === "rejected"
  ).length;

  return {
    totalVerifiedBaseUnits,
    totalConfirmedCount: confirmed.length,
    uniqueSupporters,
    averageTipBaseUnits,
    tipTotalBaseUnits,
    tipCount: tips.length,
    membershipTotalBaseUnits,
    membershipCount: memberships.length,
    tipSharePercent,
    membershipSharePercent,
    pendingOrSubmittedCount,
    failedOrRejectedCount,
    dailySeries: groupConfirmedByKey(confirmed, (d) => d.slice(0, 10)),
    weeklySeries: groupConfirmedByKey(confirmed, getIsoWeekLabel),
    monthlySeries: groupConfirmedByKey(confirmed, (d) => d.slice(0, 7)),
  };
}
