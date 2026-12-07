import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminDashboard } from "@/components/admin/admin-dashboard";
import { requireAdminUser } from "@/lib/auth/admin";

export const metadata: Metadata = {
  title: "Admin Console",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  const adminSession = await requireAdminUser();
  if (!adminSession) {
    redirect("/login?redirect=/admin");
  }

  return <AdminDashboard />;
}
