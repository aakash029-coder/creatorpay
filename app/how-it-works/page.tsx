import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, Shield } from "lucide-react";
import { HowItWorksVisual } from "@/components/sections/how-it-works-visual";

export const metadata: Metadata = {
  title: "How It Works",
  description:
    "See how creators publish a USDC payment link and how supporters approve and verify direct payments on Solana.",
};

export default function HowItWorksPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-[clamp(1rem,3vw,1.5rem)] py-[clamp(2.75rem,5vw,4rem)]">
      <div className="max-w-2xl space-y-2.5">
        <p className="text-sm font-medium text-primary">How it works</p>
        <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          Simple for creators. Explicit and safe for supporters.
        </h1>
        <p className="text-base leading-relaxed text-muted-foreground">
          CreatorPay coordinates the payment page and on-chain verification while USDC moves
          peer-to-peer on Solana.
        </p>
      </div>

      <div className="mt-10">
        <HowItWorksVisual />
      </div>

      <div className="mt-10 rounded-xl border border-border bg-card p-6 sm:p-8">
        <div className="flex items-center gap-2 text-primary">
          <Shield aria-hidden="true" className="h-5 w-5" />
          <h2 className="text-xl font-semibold text-foreground">
            How CreatorPay verifies each payment
          </h2>
        </div>
        <p className="mt-1.5 text-sm text-muted-foreground">
          CreatorPay inspects the actual Solana transaction on the server before marking any payment
          confirmed.
        </p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {[
            "Confirms transaction finality and zero on-chain execution errors",
            "Verifies the official USDC mint address and rejects look-alike tokens",
            "Confirms the destination belongs to the creator's server-verified wallet",
            "Locks the transaction signature atomically against duplicate credit",
          ].map((check) => (
            <div
              key={check}
              className="flex items-center gap-2.5 rounded-lg border border-border bg-background/70 p-3.5 text-sm text-foreground"
            >
              <Check aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />
              <span>{check}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-10 flex flex-wrap gap-3">
        <Link
          href="/signup"
          className="inline-flex h-11 min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span>Create Free Page</span>
          <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </Link>
        <Link
          href="/faq"
          className="inline-flex h-11 min-h-11 items-center justify-center rounded-lg border border-border bg-card px-6 text-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Read FAQs
        </Link>
      </div>
    </div>
  );
}
