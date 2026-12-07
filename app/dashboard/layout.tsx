import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { getPublicEnv } from "@/lib/config/env";
import { getOwnCreatorProfile } from "@/lib/db/creators";

export const metadata: Metadata = {
  title: "Creator Dashboard",
  description: "Manage your CreatorPay profile, USDC tips, memberships, and sharing tools.",
};

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const env = getPublicEnv();
  if (env.NEXT_PUBLIC_APP_MODE === "demo") {
    return <DashboardShell mode="demo">{children}</DashboardShell>;
  }

  const user = await getAuthenticatedUser();
  if (!user) {
    redirect("/login?redirect=/dashboard");
  }

  const profile = await getOwnCreatorProfile(user.id).catch(() => null);
  return (
    <DashboardShell mode="production" productionUsername={profile?.username ?? null}>
      {children}
    </DashboardShell>
  );
}
