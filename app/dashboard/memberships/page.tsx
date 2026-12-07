import type { Metadata } from "next";
import { MembershipManager } from "@/components/creator/membership-manager";

export const metadata: Metadata = {
  title: "Memberships",
  description: "Configure manual monthly USDC supporter membership tiers.",
};

export default function DashboardMembershipsPage() {
  return <MembershipManager />;
}
