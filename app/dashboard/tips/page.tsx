import type { Metadata } from "next";
import { TipConfigurator } from "@/components/creator/tip-configurator";

export const metadata: Metadata = {
  title: "Tip Configuration",
  description: "Configure preset and custom USDC tip amounts, limits, and support messages.",
};

export default function DashboardTipsPage() {
  return <TipConfigurator />;
}
