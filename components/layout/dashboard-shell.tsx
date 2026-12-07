"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Bell,
  Coins,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  RotateCcw,
  Share2,
  UserCog,
  Users,
} from "lucide-react";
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
    <div className="mx-auto w-full max-w-6xl px-[clamp(1rem,3vw,1.5rem)] py-[clamp(1.5rem,3vw,2rem)]">
      <div className="mb-6 flex flex-col justify-between gap-4 rounded-lg border border-border bg-card px-4 py-3.5 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-semibold text-foreground">Creator Dashboard</p>
          <p className="text-xs text-muted-foreground">
            {mode === "demo"
              ? "Local preview mode using sample creator data."
              : publicHandle
                ? `Managing public page /creator/${publicHandle}`
                : "Set up your creator profile and link a Solana wallet to publish your page."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {publicHandle ? (
            <Link
              href={`/creator/${publicHandle}`}
              className="inline-flex h-10 min-h-10 items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span>View Public Page</span>
              <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
            </Link>
          ) : (
            <Link
              href="/dashboard/profile"
              className="inline-flex h-10 min-h-10 items-center justify-center rounded-lg bg-primary px-3.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Edit Profile
            </Link>
          )}

          {mode === "demo" ? (
            <Button variant="ghost" size="sm" onClick={resetDemoState}>
              <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Reset preview</span>
            </Button>
          ) : (
            <Button variant="outline" size="sm" onClick={handleSignOut} disabled={signingOut}>
              <LogOut aria-hidden="true" className="h-3.5 w-3.5" />
              <span>{signingOut ? "Signing out..." : "Sign out"}</span>
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-[clamp(1.25rem,2.5vw,2rem)] lg:grid-cols-[minmax(200px,225px)_minmax(0,1fr)]">
        <aside className="min-w-0">
          <nav
            aria-label="Dashboard navigation"
            className="flex flex-wrap gap-1.5 lg:flex-col"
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

        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
