import type { Metadata } from "next";
import Link from "next/link";
import {
  BarChart3,
  CheckCircle2,
  Coins,
  QrCode,
  ShieldCheck,
  Users,
  Wallet,
} from "lucide-react";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = {
  title: "Features",
  description:
    "Explore CreatorPay features: custom USDC payment pages, signed wallet verification, manual memberships, and analytics.",
};

const FEATURE_LIST = [
  {
    icon: Wallet,
    title: "Verified Solana Wallet Linking",
    status: "Planned Week 4",
    description:
      "Connect any Wallet Standard wallet and verify ownership with a single-use signed message—no blockchain transaction required to link.",
  },
  {
    icon: Coins,
    title: "Preset & Custom USDC Tips",
    status: "Planned Weeks 2 & 4",
    description:
      "Configure preset tip buttons, minimum/maximum bounds, default amounts, and personal thank-you messages.",
  },
  {
    icon: Users,
    title: "Manual Supporter Memberships",
    status: "Planned Weeks 2 & 5",
    description:
      "Offer monthly tiers with clear benefits and suggested renewal dates. Supporters explicitly approve every renewal in their wallet.",
  },
  {
    icon: ShieldCheck,
    title: "Independent On-Chain Verification",
    status: "Planned Week 4",
    description:
      "Server-side Solana RPC verification confirms the official USDC mint, 6 decimals, destination wallet, and exact amount before crediting.",
  },
  {
    icon: BarChart3,
    title: "Decimal-Safe Analytics & CSV Export",
    status: "Planned Weeks 2 & 5",
    description:
      "Track verified USDC totals, unique supporters, and tip vs. membership breakdowns using exact integer base-unit arithmetic.",
  },
  {
    icon: QrCode,
    title: "QR Codes & Safe Embeds",
    status: "Planned Weeks 2 & 5",
    description:
      "Copy your link, download a printable QR code, or embed a safe support button without exposing private account metadata.",
  },
];

export default function FeaturesPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <div className="max-w-2xl space-y-3">
        <Badge variant="default">Platform Capabilities</Badge>
        <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Everything you need for direct USDC creator support
        </h1>
        <p className="text-base text-muted-foreground">
          Focused MVP features engineered for reliability and financial safety—without bloated tools
          or hidden custody.
        </p>
      </div>

      <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {FEATURE_LIST.map((feature) => {
          const Icon = feature.icon;
          return (
            <Card key={feature.title}>
              <CardHeader className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                    <Icon aria-hidden="true" className="h-5 w-5" />
                  </div>
                  <Badge variant="secondary">{feature.status}</Badge>
                </div>
                <CardTitle>{feature.title}</CardTitle>
                <CardDescription className="leading-relaxed">{feature.description}</CardDescription>
              </CardHeader>
            </Card>
          );
        })}
      </div>

      <div className="mt-12 flex flex-col items-start justify-between gap-4 rounded-xl border border-border bg-card p-6 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3 text-sm text-foreground">
          <CheckCircle2 aria-hidden="true" className="h-5 w-5 shrink-0 text-primary" />
          <span>Every MVP feature starts on Solana Devnet and undergoes security audits before Mainnet.</span>
        </div>
        <Link
          href="/signup"
          className="inline-flex h-10 min-h-10 shrink-0 items-center justify-center rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Create free page
        </Link>
      </div>
    </div>
  );
}
