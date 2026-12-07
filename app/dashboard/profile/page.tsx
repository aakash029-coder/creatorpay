import type { Metadata } from "next";
import { ProfileBuilder } from "@/components/creator/profile-builder";

export const metadata: Metadata = {
  title: "Profile Builder",
  description: "Edit your CreatorPay public profile, unique username, social links, and wallet.",
};

export default function DashboardProfilePage() {
  return <ProfileBuilder />;
}
