"use client";

import * as React from "react";
import { Bell, CheckCheck, Mail } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/shared/empty-state";
import { getPublicEnv } from "@/lib/config/env";
import { useDemoStore } from "@/lib/demo/demo-store";
import { buildPaymentEmailPreview } from "@/lib/notifications/email-preview";
import { getExplorerTxUrl } from "@/lib/solana/config";

export default function DashboardNotificationsPage() {
  const isProd = getPublicEnv().NEXT_PUBLIC_APP_MODE === "production";
  const { state, markNotificationRead, markAllNotificationsRead } = useDemoStore();
  const [unreadOnly, setUnreadOnly] = React.useState(false);

  const items = unreadOnly
    ? state.notifications.filter((n) => !n.isRead)
    : state.notifications;

  const sampleEmail = React.useMemo(() => {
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
  }, [state.payments, state.profile.displayName, state.profile.username]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Notification Center
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Payment alerts and local email notification preview (no paid email provider required).
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant={unreadOnly ? "default" : "outline"}
            onClick={() => setUnreadOnly((p) => !p)}
          >
            {unreadOnly ? "Showing unread" : "Filter unread"}
          </Button>
          {!isProd ? (
            <Button size="sm" variant="outline" onClick={markAllNotificationsRead}>
              <CheckCheck aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Mark all read</span>
            </Button>
          ) : null}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell aria-hidden="true" className="h-4 w-4 text-primary" />
              <span>In-App Notifications</span>
            </CardTitle>
            <CardDescription>
              Triggered only by verified payment or account events.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {items.length === 0 ? (
              <EmptyState
                icon={Bell}
                title="You're all caught up"
                description="No unread notifications right now."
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
                    {!n.isRead && !isProd ? (
                      <button
                        type="button"
                        onClick={() => markNotificationRead(n.id)}
                        className="font-medium text-primary underline-offset-2 hover:underline"
                      >
                        Mark read
                      </button>
                    ) : null}
                  </div>
                  <p className="mt-1.5 leading-relaxed">{n.message}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <Mail aria-hidden="true" className="h-4 w-4 text-primary" />
                <span>Local Email Preview</span>
              </CardTitle>
              <Badge variant="secondary">Adapter ready</Badge>
            </div>
            <CardDescription>
              Preview of the email alert emitted when a verified payment settles.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="rounded-lg border border-border bg-secondary/40 p-3">
              <p>
                <strong className="text-foreground">Subject:</strong> {sampleEmail.subject}
              </p>
              <p className="mt-1">
                <strong className="text-foreground">To:</strong> {sampleEmail.recipientLabel}
              </p>
            </div>
            <pre className="w-full max-w-full overflow-x-auto whitespace-pre-wrap break-all rounded-lg border border-border bg-background p-3 font-mono text-[11px] leading-relaxed text-foreground">
              {sampleEmail.bodyText}
            </pre>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
