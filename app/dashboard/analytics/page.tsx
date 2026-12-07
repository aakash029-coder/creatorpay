"use client";

import * as React from "react";
import Link from "next/link";
import { BarChart3, ChevronLeft, ChevronRight, Download, ExternalLink, Info } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { UsdcAmount } from "@/components/shared/usdc-amount";
import { PaymentStatusBadge } from "@/components/shared/payment-status-badge";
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
import { formatUsdcFromBaseUnits, shortenAddress } from "@/lib/money/usdc";
import { getExplorerTxUrl } from "@/lib/solana/config";

interface AnalyticsLedgerRow extends AnalyticsPaymentInput {
  signature?: string | null;
  network?: "solana:devnet" | "solana:mainnet";
}

const LEDGER_PAGE_SIZE = 10;

export default function DashboardAnalyticsPage() {
  const pubEnv = getPublicEnv();
  const isProd = pubEnv.NEXT_PUBLIC_APP_MODE === "production";
  const { state, hydrated } = useDemoStore();
  const [dateFilter, setDateFilter] = React.useState<AnalyticsDateFilter>("30d");
  const [granularity, setGranularity] = React.useState<"daily" | "weekly" | "monthly">("daily");
  const [ledgerPage, setLedgerPage] = React.useState(1);
  const [prodPayments, setProdPayments] = React.useState<AnalyticsLedgerRow[] | null>(null);
  const [prodTruncated, setProdTruncated] = React.useState(false);
  const [prodMaxRows, setProdMaxRows] = React.useState(10_000);
  const [prodLoading, setProdLoading] = React.useState(isProd);

  React.useEffect(() => {
    if (!isProd) return;
    let active = true;
    fetch("/api/dashboard/payments?all=true")
      .then((res) => res.json())
      .then((json) => {
        if (!active) return;
        const rows = (json.data?.payments ?? []) as Array<{
          id: string;
          amount_base_units: string | number;
          payment_type: "tip" | "membership";
          status: AnalyticsPaymentInput["status"];
          supporter_wallet_address: string | null;
          transaction_signature: string | null;
          network: "solana:devnet" | "solana:mainnet";
          created_at: string;
        }>;
        setProdTruncated(Boolean(json.data?.truncated));
        if (typeof json.data?.maxRows === "number") {
          setProdMaxRows(json.data.maxRows);
        }
        setProdPayments(
          rows.map((r) => ({
            id: r.id,
            amountBaseUnits: BigInt(r.amount_base_units),
            paymentType: r.payment_type,
            status: r.status,
            supporterWallet: r.supporter_wallet_address,
            signature: r.transaction_signature,
            network: r.network,
            createdAt: r.created_at,
          }))
        );
        setProdLoading(false);
      })
      .catch(() => {
        if (active) {
          setProdPayments([]);
          setProdTruncated(false);
          setProdLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [isProd]);

  const rawPayments: AnalyticsLedgerRow[] = React.useMemo(() => {
    if (isProd) return prodPayments ?? [];
    return state.payments.map((p) => ({
      id: p.id,
      amountBaseUnits: p.amountBaseUnits,
      paymentType: p.paymentType,
      status: p.status,
      supporterWallet: p.supporterWallet,
      signature: p.signature,
      network: pubEnv.NEXT_PUBLIC_SOLANA_NETWORK,
      createdAt: p.createdAt,
    }));
  }, [isProd, prodPayments, state.payments, pubEnv.NEXT_PUBLIC_SOLANA_NETWORK]);

  const filtered = React.useMemo(
    () => filterPaymentsByRange(rawPayments, dateFilter),
    [rawPayments, dateFilter]
  );

  const totalLedgerPages = Math.max(1, Math.ceil(filtered.length / LEDGER_PAGE_SIZE));
  const safeLedgerPage = Math.min(ledgerPage, totalLedgerPages);
  const pagedLedger = filtered.slice(
    (safeLedgerPage - 1) * LEDGER_PAGE_SIZE,
    safeLedgerPage * LEDGER_PAGE_SIZE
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
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Creator Analytics
          </h1>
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
                onClick={() => {
                  setDateFilter(item.id);
                  setLedgerPage(1);
                }}
              >
                {item.label}
              </Button>
            ))}
          </div>

          <a
            href="/api/dashboard/payments/export"
            download="creatorpay-payments.csv"
            className="inline-flex h-10 min-h-10 items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Download aria-hidden="true" className="h-4 w-4" />
            <span>CSV Export</span>
          </a>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="min-w-0">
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
            <CardTitle className="font-sans text-2xl font-semibold tabular-nums">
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
            <CardTitle className="font-sans text-2xl font-semibold tabular-nums">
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
        <div className="grid grid-cols-1 gap-5 md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <Card className="min-w-0">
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
                      <span className="tabular-nums text-muted-foreground">{bucket.label}</span>
                      <span className="font-medium tabular-nums text-foreground">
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

          <Card className="min-w-0">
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
                  <span className="font-medium tabular-nums text-primary">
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
                  <span className="font-medium tabular-nums text-primary">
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

      {filtered.length > 0 ? (
        <Card>
          <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Transaction History ({filtered.length})</CardTitle>
              <CardDescription>
                Paginated full-range ledger across all recorded payments in this filter window.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={safeLedgerPage <= 1}
                onClick={() => setLedgerPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Previous</span>
              </Button>
              <span className="tabular-nums text-muted-foreground">
                Page {safeLedgerPage} of {totalLedgerPages}
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={safeLedgerPage >= totalLedgerPages}
                onClick={() => setLedgerPage((p) => Math.min(totalLedgerPages, p + 1))}
              >
                <span>Next</span>
                <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {pagedLedger.map((tx) => (
              <div
                key={tx.id}
                className="flex flex-col justify-between gap-2 rounded-lg border border-border bg-background p-3.5 text-xs sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <UsdcAmount baseUnits={tx.amountBaseUnits} className="font-semibold" />
                    <Badge variant="secondary" className="capitalize">
                      {tx.paymentType}
                    </Badge>
                    <PaymentStatusBadge status={tx.status} />
                  </div>
                  <p className="font-mono text-[11px] text-muted-foreground">
                    Wallet: {tx.supporterWallet ? shortenAddress(tx.supporterWallet, 6) : "Pending"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                  <span className="tabular-nums">
                    {new Date(tx.createdAt).toLocaleDateString("en-US")}
                  </span>
                  {isProd && tx.status === "confirmed" && tx.signature ? (
                    <a
                      href={getExplorerTxUrl(
                        tx.signature,
                        tx.network ?? pubEnv.NEXT_PUBLIC_SOLANA_NETWORK
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-primary underline-offset-2 hover:underline"
                    >
                      <span>Explorer</span>
                      <ExternalLink aria-hidden="true" className="h-3 w-3" />
                    </a>
                  ) : null}
                  {tx.status === "confirmed" ? (
                    <Link
                      href={`/receipt/${tx.id}`}
                      className="font-medium text-foreground underline-offset-2 hover:underline"
                    >
                      Receipt
                    </Link>
                  ) : null}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {isProd && prodTruncated ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-foreground"
        >
          <Info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
          <span>
            This ledger exceeds {prodMaxRows.toLocaleString("en-US")} records. Metrics, transaction
            history, and CSV exports currently include the newest{" "}
            {prodMaxRows.toLocaleString("en-US")} records only. For older periods, call{" "}
            <code className="rounded bg-background/60 px-1 py-0.5 font-mono">
              /api/dashboard/payments/export?from=...&amp;to=...
            </code>{" "}
            with explicit date bounds.
          </span>
        </div>
      ) : null}

      <div className="flex items-start gap-2 rounded-lg border border-border bg-card p-4 text-xs text-muted-foreground">
        <Info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <span>
          Figures reflect gross verified USDC transfers recorded by CreatorPay—not net income after
          taxes or supporter network fees. Single-request analytics and CSV exports cover up to{" "}
          {prodMaxRows.toLocaleString("en-US")} most recent records.
        </span>
      </div>
    </div>
  );
}
