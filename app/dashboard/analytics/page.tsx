"use client";

import * as React from "react";
import { BarChart3, Download, Info } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { UsdcAmount } from "@/components/shared/usdc-amount";
import { EmptyState } from "@/components/shared/empty-state";
import { StatCardSkeleton } from "@/components/shared/loading-skeletons";
import {
  type AnalyticsDateFilter,
  type AnalyticsPaymentInput,
  computeCreatorAnalytics,
  filterPaymentsByRange,
} from "@/lib/analytics/creator-analytics";
import { getPublicEnv } from "@/lib/config/env";
import { useDemoStore } from "@/lib/demo/demo-store";
import { formatUsdcFromBaseUnits } from "@/lib/money/usdc";

export default function DashboardAnalyticsPage() {
  const isProd = getPublicEnv().NEXT_PUBLIC_APP_MODE === "production";
  const { state, hydrated } = useDemoStore();
  const [dateFilter, setDateFilter] = React.useState<AnalyticsDateFilter>("30d");
  const [granularity, setGranularity] = React.useState<"daily" | "weekly" | "monthly">("daily");
  const [prodPayments, setProdPayments] = React.useState<AnalyticsPaymentInput[] | null>(null);
  const [prodLoading, setProdLoading] = React.useState(isProd);

  React.useEffect(() => {
    if (!isProd) return;
    let active = true;
    fetch("/api/dashboard/payments?limit=50")
      .then((res) => res.json())
      .then((json) => {
        if (!active) return;
        const rows = (json.data?.payments ?? []) as Array<{
          id: string;
          amount_base_units: string | number;
          payment_type: "tip" | "membership";
          status: AnalyticsPaymentInput["status"];
          supporter_wallet_address: string | null;
          created_at: string;
        }>;
        setProdPayments(
          rows.map((r) => ({
            id: r.id,
            amountBaseUnits: BigInt(r.amount_base_units),
            paymentType: r.payment_type,
            status: r.status,
            supporterWallet: r.supporter_wallet_address,
            createdAt: r.created_at,
          }))
        );
        setProdLoading(false);
      })
      .catch(() => {
        if (active) {
          setProdPayments([]);
          setProdLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [isProd]);

  const rawPayments: AnalyticsPaymentInput[] = React.useMemo(() => {
    if (isProd) return prodPayments ?? [];
    return state.payments.map((p) => ({
      id: p.id,
      amountBaseUnits: p.amountBaseUnits,
      paymentType: p.paymentType,
      status: p.status,
      supporterWallet: p.supporterWallet,
      createdAt: p.createdAt,
    }));
  }, [isProd, prodPayments, state.payments]);

  const filtered = React.useMemo(
    () => filterPaymentsByRange(rawPayments, dateFilter),
    [rawPayments, dateFilter]
  );

  const summary = React.useMemo(() => computeCreatorAnalytics(filtered), [filtered]);
  const activeSeries =
    granularity === "daily"
      ? summary.dailySeries
      : granularity === "weekly"
        ? summary.weeklySeries
        : summary.monthlySeries;

  const maxBucket = activeSeries.reduce(
    (max, b) => (b.amountBaseUnits > max ? b.amountBaseUnits : max),
    1_000_000n
  );

  if ((isProd && prodLoading) || (!isProd && !hydrated)) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCardSkeleton />
        <StatCardSkeleton />
        <StatCardSkeleton />
        <StatCardSkeleton />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Creator Analytics
            </h1>
            {!isProd ? <Badge variant="warning">Demo Data</Badge> : null}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Calculated exclusively from verified USDC transactions using exact base-unit arithmetic.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1" role="group" aria-label="Filter analytics by date">
            {(
              [
                { id: "7d", label: "7 days" },
                { id: "30d", label: "30 days" },
                { id: "all", label: "All time" },
              ] as const
            ).map((item) => (
              <Button
                key={item.id}
                size="sm"
                variant={dateFilter === item.id ? "default" : "outline"}
                onClick={() => setDateFilter(item.id)}
              >
                {item.label}
              </Button>
            ))}
          </div>

          <a
            href="/api/dashboard/payments/export"
            className="inline-flex h-10 min-h-10 items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-sm font-medium text-foreground hover:bg-secondary"
          >
            <Download aria-hidden="true" className="h-4 w-4" />
            <span>CSV Export</span>
          </a>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Verified USDC received</CardDescription>
            <CardTitle className="text-2xl">
              <UsdcAmount baseUnits={summary.totalVerifiedBaseUnits} />
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {summary.totalConfirmedCount} confirmed payments
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Unique supporters</CardDescription>
            <CardTitle className="font-mono text-2xl tabular-nums">
              {summary.uniqueSupporters}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Distinct verified wallets
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Average tip</CardDescription>
            <CardTitle className="text-2xl">
              <UsdcAmount baseUnits={summary.averageTipBaseUnits} />
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Across {summary.tipCount} verified tips
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Unconfirmed / failed</CardDescription>
            <CardTitle className="font-mono text-2xl tabular-nums">
              {summary.pendingOrSubmittedCount + summary.failedOrRejectedCount}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {summary.pendingOrSubmittedCount} pending &middot; {summary.failedOrRejectedCount}{" "}
            failed/rejected (excluded)
          </CardContent>
        </Card>
      </div>

      {summary.totalConfirmedCount === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No confirmed payments in this date range"
          description="Pending, failed, and rejected attempts are excluded from earnings totals."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Period Chart */}
          <Card className="lg:col-span-7">
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Verified Earnings Breakdown</CardTitle>
                <CardDescription>Grouped by UTC calendar period.</CardDescription>
              </div>
              <div className="flex gap-1" role="group" aria-label="Chart granularity">
                {(["daily", "weekly", "monthly"] as const).map((g) => (
                  <Button
                    key={g}
                    size="sm"
                    variant={granularity === g ? "default" : "outline"}
                    onClick={() => setGranularity(g)}
                    className="capitalize"
                  >
                    {g}
                  </Button>
                ))}
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {activeSeries.map((bucket) => {
                const widthPct = Math.max(
                  8,
                  Number((bucket.amountBaseUnits * 100n) / maxBucket)
                );
                return (
                  <div key={bucket.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono text-muted-foreground">{bucket.label}</span>
                      <span className="font-mono font-medium tabular-nums text-foreground">
                        ${formatUsdcFromBaseUnits(bucket.amountBaseUnits)} USDC ({bucket.count})
                      </span>
                    </div>
                    <div className="h-3 w-full overflow-hidden rounded-full bg-secondary">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          {/* Tips vs Memberships Split */}
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>Tips vs. Memberships</CardTitle>
              <CardDescription>Share of confirmed USDC volume.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5 rounded-lg border border-border bg-background p-3.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-foreground">
                    One-time tips ({summary.tipCount})
                  </span>
                  <span className="font-mono tabular-nums text-primary">
                    {summary.tipSharePercent}%
                  </span>
                </div>
                <UsdcAmount baseUnits={summary.tipTotalBaseUnits} className="text-lg font-semibold" />
              </div>

              <div className="space-y-1.5 rounded-lg border border-border bg-background p-3.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-foreground">
                    Manual memberships ({summary.membershipCount})
                  </span>
                  <span className="font-mono tabular-nums text-primary">
                    {summary.membershipSharePercent}%
                  </span>
                </div>
                <UsdcAmount
                  baseUnits={summary.membershipTotalBaseUnits}
                  className="text-lg font-semibold"
                />
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <div className="flex items-start gap-2 rounded-xl border border-border bg-card p-4 text-xs text-muted-foreground">
        <Info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <span>
          Figures reflect gross verified USDC transfers recorded by CreatorPay—not net income after
          taxes, local obligations, or supporter network fees.
        </span>
      </div>
    </div>
  );
}
