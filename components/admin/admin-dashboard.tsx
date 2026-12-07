"use client";

import * as React from "react";
import { AlertTriangle, Shield, ShieldAlert, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { UsdcAmount } from "@/components/shared/usdc-amount";
import { StatCardSkeleton } from "@/components/shared/loading-skeletons";
import { ErrorState } from "@/components/shared/error-state";

interface AdminOverviewData {
  mode: "demo" | "production";
  health: { status: string; network: string };
  totals: {
    creators: number;
    profiles: number;
    verifiedPayments: number;
    verifiedVolumeBaseUnits: string;
  };
  creators: Array<{
    id: string;
    userId: string;
    username: string;
    displayName: string;
    isPublic: boolean;
    accountStatus: "active" | "suspended";
  }>;
  verificationFailures: Array<{
    id: string;
    status: string;
    reason: string;
    createdAt: string;
  }>;
  abuseReports: Array<{
    id: string;
    creatorUsername: string;
    reason: string;
    status: string;
    createdAt: string;
  }>;
  auditLogs: Array<{
    id: string;
    action: string;
    targetType: string;
    targetId: string;
    createdAt: string;
  }>;
}

export function AdminDashboard() {
  const [data, setData] = React.useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [actionNotice, setActionNotice] = React.useState<string | null>(null);

  const loadOverview = React.useCallback(async () => {
    const res = await fetch("/api/admin/overview");
    if (!res.ok) {
      throw new Error("Administrator access denied or unavailable.");
    }
    const json = (await res.json()) as { ok: boolean; data?: AdminOverviewData };
    if (!json.ok || !json.data) {
      throw new Error("Could not load admin overview.");
    }
    return json.data;
  }, []);

  React.useEffect(() => {
    let active = true;
    loadOverview()
      .then((d) => {
        if (!active) return;
        setData(d);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load admin overview.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadOverview]);

  async function toggleCreatorStatus(userId: string, current: "active" | "suspended") {
    setActionNotice(null);
    const next = current === "active" ? "suspended" : "active";
    const res = await fetch(`/api/admin/creators/${userId}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        accountStatus: next,
        reason: `Admin moderation toggle to ${next}`,
      }),
    });
    const json = (await res.json()) as { ok: boolean; error?: { message: string } };
    if (!res.ok || !json.ok) {
      setActionNotice(json.error?.message ?? "Could not update status.");
      return;
    }
    const refreshed = await loadOverview();
    setData(refreshed);
    setActionNotice(`Updated creator account status to ${next} (logged in audit trail).`);
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-4">
          <StatCardSkeleton />
          <StatCardSkeleton />
          <StatCardSkeleton />
          <StatCardSkeleton />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 sm:px-6">
        <ErrorState title="Admin Console Unavailable" message={error ?? "Access denied."} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="flex items-center gap-2">
            <Shield aria-hidden="true" className="h-5 w-5 text-primary" />
            <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              Platform Administration
            </h1>
            {data.mode === "demo" ? <Badge variant="warning">Demo Admin View</Badge> : null}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Server-authorized oversight. Admins never have access to wallet private keys and cannot
            modify verified payment amounts.
          </p>
        </div>
        <Badge variant="success">
          Health: {data.health.status} ({data.health.network})
        </Badge>
      </div>

      {actionNotice ? (
        <div
          role="status"
          className="rounded-lg border border-primary/30 bg-accent/60 p-3 text-xs text-accent-foreground"
        >
          {actionNotice}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Registered users</CardDescription>
            <CardTitle className="font-sans text-2xl font-semibold tabular-nums">
              {data.totals.creators}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Creator profiles</CardDescription>
            <CardTitle className="font-sans text-2xl font-semibold tabular-nums">
              {data.totals.profiles}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Verified payments</CardDescription>
            <CardTitle className="font-sans text-2xl font-semibold tabular-nums">
              {data.totals.verifiedPayments}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Verified USDC volume</CardDescription>
            <CardTitle className="text-2xl">
              <UsdcAmount baseUnits={BigInt(data.totals.verifiedVolumeBaseUnits)} />
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="text-base">Creator Account Status</CardTitle>
            <CardDescription>Moderate page availability without altering ledger history.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.creators.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background p-3 text-xs"
              >
                <div>
                  <p className="font-semibold text-foreground">
                    {c.displayName} (@{c.username})
                  </p>
                  <p className="text-muted-foreground">
                    {c.isPublic ? "Public" : "Hidden"} &middot; Status: {c.accountStatus}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant={c.accountStatus === "active" ? "outline" : "default"}
                  onClick={() => void toggleCreatorStatus(c.userId, c.accountStatus)}
                >
                  {c.accountStatus === "active" ? "Suspend" : "Restore"}
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertTriangle aria-hidden="true" className="h-4 w-4 text-amber-500" />
              <span>Abuse Reports &amp; Verification Failures</span>
            </CardTitle>
            <CardDescription>Recent moderation &amp; Solana verification alerts.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            {data.abuseReports.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background p-3"
              >
                <div>
                  <p className="font-medium text-foreground">@{r.creatorUsername}</p>
                  <p className="text-muted-foreground">{r.reason}</p>
                </div>
                <Badge variant="warning">{r.status}</Badge>
              </div>
            ))}
            {data.verificationFailures.map((f) => (
              <div
                key={f.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50/50 p-3 dark:border-rose-900/50 dark:bg-rose-950/30"
              >
                <span className="flex items-center gap-1.5 text-foreground">
                  <ShieldAlert aria-hidden="true" className="h-3.5 w-3.5 text-rose-500" />
                  {f.reason}
                </span>
                <Badge variant="destructive">{f.status}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck aria-hidden="true" className="h-4 w-4 text-primary" />
            <span>Admin Audit Trail</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-xs">
          {data.auditLogs.map((log) => (
            <div
              key={log.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2 font-mono"
            >
              <span>
                {log.action} &rarr; {log.targetType}:{log.targetId}
              </span>
              <span className="text-muted-foreground">{log.createdAt}</span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
