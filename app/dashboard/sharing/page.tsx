import type { Metadata } from "next";
import { SharingTools } from "@/components/creator/sharing-tools";

export const metadata: Metadata = {
  title: "Sharing & QR Tools",
  description: "Copy your CreatorPay link, download QR codes, and embed a safe payment button.",
};

export default function DashboardSharingPage() {
  return <SharingTools />;
}
