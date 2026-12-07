"use client";

import * as React from "react";
import { Bell, CheckCheck, Mail } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/shared/empty-state";
import { StatCardSkeleton } from "@/components/shared/loading-skeletons";
import { getPublicEnv } from "@/lib/config/env";
import { useDemoStore } from "@/lib/demo/demo-store";
import { buildPaymentEmailPreview } from "@/lib/notifications/email-preview";
import { getExplorerTxUrl } from "@/lib/solana/config";

interface NotificationRow {
  id: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export default function DashboardNotificationsPage() {
  const isProd = getPublicEnv().NEXT_PUBLIC_APP_MODE === "production";
  const { state, markNotificationRead, markAllNotificationsRead } = useDemoStore();
  const [unreadOnly, setUnreadOnly] = React.useState(false);
  const [prodLoading, setProdLoading] = React.useState(isProd);
  const [prodItems, setProdItems] = React.useState<NotificationRow[]>([]);
  const [notifError, setNotifError] = React.useState<string | null>(null);

  const fetchProdNotifications = React.useCallback(async (): Promise<NotificationRow[]> => {
    const res = await fetch("/api/dashboard/notifications?limit=30");
    const json = (await res.json()) as {
      ok: boolean;
      data?: {
        notifications?: Array<{
          id: string;
          title: string;
          message: string;
          is_read: boolean;
          created_at: string;
        }>;
      };
    };
    return (json.data?.notifications ?? []).map((n) => ({
      id: n.id,
      title: n.title,
      message: n.message,
      isRead: n.is_read,
      createdAt: n.created_at,
    }));
  }, []);

  React.useEffect(() => {
    if (!isProd) return;
    let active = true;
    fetchProdNotifications()
      .then((mapped) => {
        if (active) setProdItems(mapped);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setProdLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isProd, fetchProdNotifications]);

  const sourceItems: NotificationRow[] = isProd ? prodItems : state.notifications;
  const items = unreadOnly ? sourceItems.filter((n) => !n.isRead) : sourceItems;

  const sampleEmail = React.useMemo(() => {
    if (isProd) return null;
    const firstConfirmed = state.payments.find((p) => p.status === "confirmed");
    return buildPaymentEmailPreview({
      creatorDisplayName: state.profile.displayName,
      creatorUsername: state.profile.username,
      amountBaseUnits: firstConfirmed?.amountBaseUnits ?? 10_000_000n,
      paymentType: firstConfirmed?.paymentType ?? "tip",
      supporterWallet:
        firstConfirmed?.supporterWallet ?? "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM",
      explorerUrl: getExplorerTxUrl(
        firstConfirmed?.signature ?? "5VERv8NM",
        getPublicEnv().NEXT_PUBLIC_SOLANA_NETWORK
      ),
    });
  }, [isProd, state.payments, state.profile.displayName, state.profile.username]);

  async function handleMarkRead(id: string) {
    setNotifError(null);
    if (!isProd) {
      markNotificationRead(id);
      return;
    }
    const res = await fetch(`/api/dashboard/notifications/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isRead: true }),
    });
    if (!res.ok) {
      setNotifError("Could not mark notification as read.");
      return;
    }
    const updated = await fetchProdNotifications();
    setProdItems(updated);
  }

  async function handleMarkAllRead() {
    setNotifError(null);
    if (!isProd) {
      markAllNotificationsRead();
      return;
    }
    const res = await fetch("/api/dashboard/notifications", { method: "PATCH" });
    if (!res.ok) {
      setNotifError("Could not mark all notifications as read.");
      return;
    }
    const updated = await fetchProdNotifications();
    setProdItems(updated);
  }

  if (isProd && prodLoading) {
    return <StatCardSkeleton />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Notification Center
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Payment alerts and account updates triggered by verified on-chain activity.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant={unreadOnly ? "default" : "outline"}
            onClick={() => setUnreadOnly((p) => !p)}
          >
            {unreadOnly ? "Showing Unread" : "Filter Unread"}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={sourceItems.every((n) => n.isRead)}
            onClick={() => void handleMarkAllRead()}
          >
            <CheckCheck aria-hidden="true" className="h-3.5 w-3.5" />
            <span>Mark All Read</span>
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell aria-hidden="true" className="h-4 w-4 text-primary" />
              <span>In-App Notifications</span>
            </CardTitle>
            <CardDescription>Triggered by verified payment or account events.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {notifError ? (
              <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                {notifError}
              </p>
            ) : null}
            {items.length === 0 ? (
              <EmptyState
                icon={Bell}
                title="You're all caught up"
                description="No notifications to display right now."
              />
            ) : (
              items.map((n) => (
                <div
                  key={n.id}
                  className={`rounded-lg border p-4 text-xs ${
                    n.isRead
                      ? "border-border bg-background text-muted-foreground"
                      : "border-primary/30 bg-accent/40 text-foreground"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-foreground">{n.title}</p>
                      {!n.isRead ? <Badge variant="default">Unread</Badge> : null}
                    </div>
                    {!n.isRead ? (
                      <button
                        type="button"
                        onClick={() => void handleMarkRead(n.id)}
                        className="font-medium text-primary underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        Mark read
                      </button>
                    ) : null}
                  </div>
                  <p className="mt-1.5 leading-relaxed">{n.message}</p>
                  <p className="mt-2 text-[11px] tabular-nums text-muted-foreground">
                    {new Date(n.createdAt).toLocaleString("en-US")}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {!isProd && sampleEmail ? (
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Mail aria-hidden="true" className="h-4 w-4 text-primary" />
                <span>Email Alert Template (Demo Preview)</span>
              </CardTitle>
              <CardDescription>
                Sample payment notification template rendered locally in Demo Mode.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="rounded-lg border border-border bg-secondary/40 p-3">
                <span className="text-muted-foreground">Subject: </span>
                <span className="font-semibold text-foreground">{sampleEmail.subject}</span>
              </div>
              <pre className="w-full max-w-full overflow-x-auto whitespace-pre-wrap break-all rounded-lg border border-border bg-background p-3 font-mono text-[11px] leading-relaxed text-foreground">
                {sampleEmail.bodyText}
              </pre>
            </CardContent>
          </Card>
        ) : (
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Mail aria-hidden="true" className="h-4 w-4 text-primary" />
                <span>Outbound Email Status</span>
              </CardTitle>
              <CardDescription>
                Clear separation between live in-app payment alerts and transactional email.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-xs text-muted-foreground">
              <div className="flex items-center justify-between rounded-lg border border-border bg-background p-3">
                <span className="font-medium text-foreground">In-app notifications</span>
                <Badge variant="success">Active (PostgreSQL)</Badge>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-border bg-background p-3">
                <span className="font-medium text-foreground">Payment &amp; renewal emails</span>
                <Badge variant="warning">Provider Not Configured</Badge>
              </div>
              <p className="leading-relaxed">
                Verified USDC payments automatically create in-app notifications here. Outbound
                email receipts and renewal reminders are not sent until a transactional SMTP /
                email provider (such as Resend or Postmark) is configured—authentication emails
                (signup verification and password reset) are managed separately by Supabase Auth.
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
