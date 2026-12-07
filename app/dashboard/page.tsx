"use client";

import * as React from "react";
import Link from "next/link";
import {
  Bell,
  CheckCheck,
  Coins,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Share2,
  UserCog,
  Users,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { UsdcAmount } from "@/components/shared/usdc-amount";
import { PaymentStatusBadge, type PaymentStatus } from "@/components/shared/payment-status-badge";
import { WalletStatusBadge } from "@/components/shared/wallet-status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { StatCardSkeleton, TableRowSkeleton } from "@/components/shared/loading-skeletons";
import { EarningsChart } from "@/components/creator/earnings-chart";
import { useDemoStore } from "@/lib/demo/demo-store";
import { getPublicEnv } from "@/lib/config/env";
import { getExplorerTxUrl } from "@/lib/solana/config";
import { shortenAddress, sumBaseUnits } from "@/lib/money/usdc";

type ViewState = "ready" | "loading" | "empty" | "error";

interface ProductionDashboardData {
  profile: {
    displayName: string;
    username: string;
    isPublic: boolean;
    walletAddress: string | null;
  } | null;
  metrics: {
    totalVerifiedCount: number;
    totalVerifiedBaseUnits: string;
    totalTipsBaseUnits: string;
    uniqueSupporters: number;
  };
  payments: Array<{
    id: string;
    supporter_wallet_address: string | null;
    amount_base_units: string | number;
    payment_type: "tip" | "membership";
    status: PaymentStatus;
    transaction_signature: string | null;
    supporter_note: string | null;
    created_at: string;
  }>;
  notifications: Array<{
    id: string;
    title: string;
    message: string;
    is_read: boolean;
    created_at: string;
  }>;
}

export default function DashboardPage() {
  const isProd = getPublicEnv().NEXT_PUBLIC_APP_MODE === "production";
  const { state, hydrated, markNotificationRead, markAllNotificationsRead } = useDemoStore();
  const [viewState, setViewState] = React.useState<ViewState>("ready");
  const [copiedWallet, setCopiedWallet] = React.useState(false);

  const [prodData, setProdData] = React.useState<ProductionDashboardData | null>(null);
  const [prodState, setProdState] = React.useState<ViewState>(isProd ? "loading" : "ready");

  const fetchProductionData = React.useCallback(async () => {
    const [profileRes, paymentsRes, notifsRes] = await Promise.all([
      fetch("/api/dashboard/profile"),
      fetch("/api/dashboard/payments?limit=20"),
      fetch("/api/dashboard/notifications?limit=10"),
    ]);

    if (!profileRes.ok || !paymentsRes.ok || !notifsRes.ok) {
      throw new Error("Dashboard fetch failed");
    }

    const [profileJson, paymentsJson, notifsJson] = await Promise.all([
      profileRes.json(),
      paymentsRes.json(),
      notifsRes.json(),
    ]);

    const payments = paymentsJson.data?.payments ?? [];
    const profile = profileJson.data?.profile
      ? {
          displayName: profileJson.data.profile.display_name,
          username: profileJson.data.profile.username,
          isPublic: profileJson.data.profile.is_public,
          walletAddress: (profileJson.data?.walletAddress as string | null) ?? null,
        }
      : null;

    return {
      data: {
        profile,
        metrics: paymentsJson.data?.metrics ?? {
          totalVerifiedCount: 0,
          totalVerifiedBaseUnits: "0",
          totalTipsBaseUnits: "0",
          uniqueSupporters: 0,
        },
        payments,
        notifications: notifsJson.data?.notifications ?? [],
      },
      view: (payments.length === 0 ? "empty" : "ready") as ViewState,
    };
  }, []);

  const loadProductionDashboard = React.useCallback(async () => {
    if (!isProd) return;
    setProdState("loading");
    try {
      const result = await fetchProductionData();
      setProdData(result.data);
      setProdState(result.view);
    } catch {
      setProdState("error");
    }
  }, [isProd, fetchProductionData]);

  React.useEffect(() => {
    if (!isProd) return;
    let active = true;
    fetchProductionData()
      .then((result) => {
        if (!active) return;
        setProdData(result.data);
        setProdState(result.view);
      })
      .catch(() => {
        if (active) setProdState("error");
      });
    return () => {
      active = false;
    };
  }, [isProd, fetchProductionData]);

  const effectiveView: ViewState = isProd ? prodState : !hydrated ? "loading" : viewState;

  const confirmedPayments = React.useMemo(
    () => state.payments.filter((p) => p.status === "confirmed"),
    [state.payments]
  );

  const totalReceivedBaseUnits = isProd
    ? BigInt(prodData?.metrics.totalVerifiedBaseUnits ?? "0")
    : sumBaseUnits(confirmedPayments.map((p) => p.amountBaseUnits));

  const totalTipsBaseUnits = isProd
    ? BigInt(prodData?.metrics.totalTipsBaseUnits ?? "0")
    : sumBaseUnits(
        confirmedPayments
          .filter((p) => p.paymentType === "tip")
          .map((p) => p.amountBaseUnits)
      );

  const uniqueSupporters = isProd
    ? (prodData?.metrics.uniqueSupporters ?? 0)
    : new Set(confirmedPayments.map((p) => p.supporterWallet)).size;

  const displayName = isProd
    ? (prodData?.profile?.displayName ?? "Creator")
    : state.profile.displayName;
  const activeUsername = isProd
    ? (prodData?.profile?.username ?? "")
    : state.profile.username;
  const isPublic = isProd ? Boolean(prodData?.profile?.isPublic) : state.profile.isPublic;
  const activeWallet = isProd
    ? (prodData?.profile?.walletAddress ?? "")
    : state.profile.walletAddress;

  const notifications = isProd
    ? (prodData?.notifications ?? []).map((n) => ({
        id: n.id,
        title: n.title,
        message: n.message,
        isRead: n.is_read,
      }))
    : state.notifications;

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const prodEarningsSeries = React.useMemo(() => {
    if (!isProd || !prodData) return [];
    const confirmed = prodData.payments.filter((p) => p.status === "confirmed");
    if (confirmed.length === 0) return [];
    const byDay = new Map<string, bigint>();
    for (const p of confirmed) {
      const day = new Date(p.created_at).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });
      byDay.set(day, (byDay.get(day) ?? 0n) + BigInt(p.amount_base_units));
    }
    return Array.from(byDay.entries())
      .slice(-7)
      .map(([day, amountBaseUnits]) => ({ day, amountBaseUnits }));
  }, [isProd, prodData]);

  async function handleCopyWallet() {
    if (!activeWallet) return;
    try {
      await navigator.clipboard.writeText(activeWallet);
      setCopiedWallet(true);
      window.setTimeout(() => setCopiedWallet(false), 2000);
    } catch {
      setCopiedWallet(false);
    }
  }

  async function handleMarkRead(id: string) {
    if (!isProd) {
      markNotificationRead(id);
      return;
    }
    await fetch(`/api/dashboard/notifications/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isRead: true }),
    });
    await loadProductionDashboard();
  }

  const displayedPayments = isProd
    ? (prodData?.payments ?? []).map((p) => ({
        id: p.id,
        amountBaseUnits: BigInt(p.amount_base_units),
        paymentType: p.payment_type,
        status: p.status,
        supporterWallet: p.supporter_wallet_address ?? "Pending wallet",
        signature: p.transaction_signature ?? "Pending signature",
        note: p.supporter_note ?? undefined,
        createdAt: p.created_at,
      }))
    : state.payments;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Creator Overview
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Welcome back, {displayName}. Track verified USDC activity and manage your page.
          </p>
        </div>

        {!isProd ? (
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Preview UI states">
            {(
              [
                { id: "ready", label: "Sample data" },
                { id: "loading", label: "Loading" },
                { id: "empty", label: "Empty" },
                { id: "error", label: "Error" },
              ] as const
            ).map((item) => (
              <Button
                key={item.id}
                size="sm"
                variant={viewState === item.id ? "default" : "outline"}
                onClick={() => setViewState(item.id)}
              >
                {item.label}
              </Button>
            ))}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <a
              href="#recent-payments"
              className="inline-flex h-10 min-h-10 items-center justify-center rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              View Payments
            </a>
            <a
              href="/api/dashboard/payments/export"
              download="creatorpay-payments.csv"
              className="inline-flex h-10 min-h-10 items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Download aria-hidden="true" className="h-4 w-4" />
              <span>Export CSV</span>
            </a>
          </div>
        )}
      </div>

      {effectiveView === "error" ? (
        <ErrorState
          title="Could not load dashboard metrics"
          message={
            isProd
              ? "Unable to reach the CreatorPay backend right now. Please retry."
              : "Simulated connection error preview. No payment records were affected."
          }
          onRetry={() => (isProd ? void loadProductionDashboard() : setViewState("ready"))}
        />
      ) : null}

      {effectiveView === "loading" ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
          </div>
          <TableRowSkeleton rows={4} />
        </div>
      ) : null}

      {effectiveView === "empty" ? (
        <EmptyState
          icon={Coins}
          title="No verified USDC payments yet"
          description={
            isProd && !prodData?.profile
              ? "Finish setting up your creator profile and link a Solana wallet to start accepting USDC."
              : "Share your CreatorPay link to receive your first direct tip or manual membership payment."
          }
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link
                href={isProd && !prodData?.profile ? "/dashboard/profile" : "/dashboard/sharing"}
                className="inline-flex h-10 min-h-10 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {isProd && !prodData?.profile ? "Edit Profile" : "Share Payment Link"}
              </Link>
              {!isProd ? (
                <Button variant="outline" onClick={() => setViewState("ready")}>
                  Restore sample view
                </Button>
              ) : null}
            </div>
          }
        />
      ) : null}

      {effectiveView === "ready" ? (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="min-w-0">
              <CardHeader className="pb-2">
                <CardDescription>Total received</CardDescription>
                <CardTitle className="text-2xl">
                  <UsdcAmount baseUnits={totalReceivedBaseUnits} />
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {isProd ? "Verified on-chain USDC only" : "Sample records only"}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Total tips</CardDescription>
                <CardTitle className="text-2xl">
                  <UsdcAmount baseUnits={totalTipsBaseUnits} />
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Direct supporter tips
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Supporters</CardDescription>
                <CardTitle className="font-sans text-2xl font-semibold tabular-nums">
                  {uniqueSupporters}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Unique verified wallets
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Page status</CardDescription>
                <div className="pt-1">
                  {isPublic ? (
                    <Badge variant="success">
                      <Eye aria-hidden="true" className="h-3.5 w-3.5" />
                      Public &amp; Live
                    </Badge>
                  ) : (
                    <Badge variant="secondary">
                      <EyeOff aria-hidden="true" className="h-3.5 w-3.5" />
                      Hidden from public
                    </Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent className="truncate text-xs text-muted-foreground">
                {activeUsername ? `/@${activeUsername}` : "Profile setup incomplete"}
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <Card className="min-w-0">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle>Payout Wallet Status</CardTitle>
                  <WalletStatusBadge
                    state={activeWallet ? (isProd ? "verified" : state.profile.walletState) : "disconnected"}
                    address={activeWallet || null}
                    networkLabel={isProd ? "Devnet" : "Preview"}
                  />
                </div>
                <CardDescription>
                  USDC payments go straight to this non-custodial Solana address.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-secondary/40 px-3 py-2.5">
                  <span className="truncate font-mono text-xs tabular-nums text-foreground">
                    {activeWallet || "No verified wallet linked yet"}
                  </span>
                  {activeWallet ? (
                    <Button variant="ghost" size="sm" onClick={handleCopyWallet}>
                      <Copy aria-hidden="true" className="h-3.5 w-3.5" />
                      <span>{copiedWallet ? "Copied" : "Copy Address"}</span>
                    </Button>
                  ) : null}
                </div>
                <p className="text-xs text-muted-foreground">
                  Connect and sign a verification message in Edit Profile to link your wallet.
                </p>
              </CardContent>
            </Card>

            <Card className="min-w-0">
              <CardHeader>
                <CardTitle>Quick Actions</CardTitle>
                <CardDescription>Manage your payment page and sharing tools.</CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <Link
                  href="/dashboard/profile"
                  className="flex min-h-11 items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <UserCog aria-hidden="true" className="h-4 w-4 text-primary" />
                  <span>Edit Profile</span>
                </Link>
                <Link
                  href="/dashboard/tips"
                  className="flex min-h-11 items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Coins aria-hidden="true" className="h-4 w-4 text-primary" />
                  <span>Configure Tips</span>
                </Link>
                <Link
                  href="/dashboard/memberships"
                  className="flex min-h-11 items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Users aria-hidden="true" className="h-4 w-4 text-primary" />
                  <span>Memberships</span>
                </Link>
                <Link
                  href="/dashboard/sharing"
                  className="flex min-h-11 items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Share2 aria-hidden="true" className="h-4 w-4 text-primary" />
                  <span>Share &amp; QR</span>
                </Link>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
            <div className="min-w-0">
              <EarningsChart
                series={isProd ? prodEarningsSeries : state.earningsSeries}
                isDemo={!isProd}
              />
            </div>

            <Card className="min-w-0">
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Bell aria-hidden="true" className="h-4 w-4 text-primary" />
                    <span>Notifications</span>
                    {unreadCount > 0 ? <Badge variant="default">{unreadCount} new</Badge> : null}
                  </CardTitle>
                  <CardDescription>Account and verified payment alerts</CardDescription>
                </div>
                {!isProd && unreadCount > 0 ? (
                  <Button variant="ghost" size="sm" onClick={markAllNotificationsRead}>
                    <CheckCheck aria-hidden="true" className="h-3.5 w-3.5" />
                    <span>Mark all read</span>
                  </Button>
                ) : null}
              </CardHeader>
              <CardContent className="space-y-2.5">
                {notifications.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No notifications yet.</p>
                ) : (
                  notifications.map((notif) => (
                    <div
                      key={notif.id}
                      className={`rounded-lg border p-3 text-xs ${
                        notif.isRead
                          ? "border-border bg-background text-muted-foreground"
                          : "border-primary/30 bg-accent/40 text-foreground"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-semibold text-foreground">{notif.title}</p>
                        {!notif.isRead ? (
                          <button
                            type="button"
                            onClick={() => void handleMarkRead(notif.id)}
                            className="shrink-0 font-medium text-primary underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            Mark read
                          </button>
                        ) : null}
                      </div>
                      <p className="mt-1 leading-relaxed">{notif.message}</p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>

          <Card id="recent-payments">
            <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Recent Payments</CardTitle>
                <CardDescription>
                  Only confirmed payments are counted toward your total received balance.
                </CardDescription>
              </div>
              <Badge variant="outline">{isProd ? "Verified ledger" : "Sample ledger"}</Badge>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {displayedPayments.map((payment) => (
                  <div
                    key={payment.id}
                    className="flex flex-col justify-between gap-3 rounded-lg border border-border bg-background p-4 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <UsdcAmount
                          baseUnits={payment.amountBaseUnits}
                          className="text-base font-semibold"
                        />
                        <Badge variant="secondary" className="capitalize">
                          {payment.paymentType}
                        </Badge>
                        <PaymentStatusBadge status={payment.status} />
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Supporter:{" "}
                        <span className="font-mono">
                          {shortenAddress(payment.supporterWallet, 6)}
                        </span>{" "}
                        &middot; Signature:{" "}
                        <span className="font-mono">{shortenAddress(payment.signature, 6)}</span>
                      </p>
                      {payment.note ? (
                        <p className="text-xs text-muted-foreground">&ldquo;{payment.note}&rdquo;</p>
                      ) : null}
                    </div>

                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span className="tabular-nums">
                        {new Date(payment.createdAt).toLocaleDateString("en-US")}
                      </span>
                      {isProd && payment.signature && payment.signature !== "Pending signature" ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <a
                            href={getExplorerTxUrl(
                              payment.signature,
                              getPublicEnv().NEXT_PUBLIC_SOLANA_NETWORK
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1 text-xs font-medium text-foreground hover:bg-secondary"
                          >
                            <ExternalLink aria-hidden="true" className="h-3 w-3" />
                            <span>View on Explorer</span>
                          </a>
                          {payment.status === "confirmed" ? (
                            <Link
                              href={`/receipt/${payment.id}`}
                              className="inline-flex items-center rounded-md border border-border px-2.5 py-1 text-xs font-medium text-foreground hover:bg-secondary"
                            >
                              Receipt
                            </Link>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  );
}
