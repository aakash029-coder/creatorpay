"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Bell,
  Coins,
  ExternalLink,
  FlaskConical,
  LayoutDashboard,
  LogOut,
  RotateCcw,
  Share2,
  UserCog,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useDemoStore } from "@/lib/demo/demo-store";
import { cn } from "@/lib/utils";

const DASHBOARD_NAV = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/dashboard/profile", label: "Profile", icon: UserCog },
  { href: "/dashboard/tips", label: "Tip settings", icon: Coins },
  { href: "/dashboard/memberships", label: "Memberships", icon: Users },
  { href: "/dashboard/notifications", label: "Notifications", icon: Bell },
  { href: "/dashboard/sharing", label: "Share & QR", icon: Share2 },
];

export function DashboardShell({
  children,
  mode = "demo",
  productionUsername,
}: {
  children: React.ReactNode;
  mode?: "demo" | "production";
  productionUsername?: string | null;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { state, resetDemoState } = useDemoStore();
  const [signingOut, setSigningOut] = React.useState(false);

  const publicHandle =
    mode === "demo" ? state.profile.username : (productionUsername ?? null);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center">
        {mode === "demo" ? (
          <div className="flex flex-wrap items-center gap-2.5">
            <Badge variant="warning">
              <FlaskConical aria-hidden="true" className="h-3.5 w-3.5" />
              Demo Workspace
            </Badge>
            <span className="text-sm text-muted-foreground">
              Sample creator metrics only — not live blockchain balances.
            </span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2.5">
            <Badge variant="success">Live Creator Workspace</Badge>
            <span className="text-sm text-muted-foreground">
              Authenticated via Supabase SSR session.
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {publicHandle ? (
            <Link
              href={`/creator/${publicHandle}`}
              className="inline-flex h-10 min-h-10 items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span>View public page</span>
              <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
            </Link>
          ) : null}

          {mode === "demo" ? (
            <Button variant="ghost" size="sm" onClick={resetDemoState}>
              <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
              Reset demo
            </Button>
          ) : (
            <Button variant="outline" size="sm" onClick={handleSignOut} disabled={signingOut}>
              <LogOut aria-hidden="true" className="h-3.5 w-3.5" />
              <span>{signingOut ? "Signing out..." : "Sign out"}</span>
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        <aside className="min-w-0 lg:col-span-3">
          <nav
            aria-label="Dashboard navigation"
            className="flex gap-1.5 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0"
          >
            {DASHBOARD_NAV.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "inline-flex min-h-10 shrink-0 items-center gap-2.5 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                  )}
                >
                  <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </aside>

        <div className="min-w-0 lg:col-span-9">{children}</div>
      </div>
    </div>
  );
}
