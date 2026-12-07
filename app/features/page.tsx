import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { FeaturesShowcase } from "@/components/sections/features-showcase";

export const metadata: Metadata = {
  title: "Features",
  description:
    "Explore CreatorPay features: custom USDC payment pages, signed wallet verification, manual memberships, and analytics.",
};

export default function FeaturesPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-[clamp(1rem,3vw,1.5rem)] py-[clamp(2.75rem,5vw,4rem)]">
      <div className="max-w-2xl space-y-2.5">
        <p className="text-sm font-medium text-primary">Features</p>
        <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          Everything you need for direct USDC creator support
        </h1>
        <p className="text-base leading-relaxed text-muted-foreground">
          Built for clarity, direct wallet payouts, and verifiable on-chain accounting—without
          platform custody or unnecessary complexity.
        </p>
      </div>

      <div className="mt-10">
        <FeaturesShowcase />
      </div>

      <div className="glass-surface mt-12 flex flex-col items-start justify-between gap-4 rounded-xl border border-border p-6 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3 text-sm text-foreground">
          <CheckCircle2 aria-hidden="true" className="h-5 w-5 shrink-0 text-primary" />
          <span>Payments move directly from your supporter&apos;s wallet to yours in verified USDC.</span>
        </div>
        <Link
          href="/signup"
          className="inline-flex h-10 min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span>Create Free Page</span>
          <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
