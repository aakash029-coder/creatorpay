import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { ScrollReveal } from "@/components/motion/primitives";

const STARTER_FEATURES = [
  "Custom /creator/username payment page",
  "Preset and custom USDC tip amounts",
  "Manual monthly supporter membership tiers",
  "Verified payment history and CSV export",
  "Downloadable QR code and embeddable support card",
];

export function PricingSpotlight() {
  return (
    <div className="grid grid-cols-1 gap-[clamp(1rem,2.2vw,1.5rem)] min-[720px]:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <ScrollReveal className="min-w-0">
        <div className="glass-surface relative flex h-full min-w-0 flex-col justify-between overflow-hidden rounded-xl border border-primary/35 p-[clamp(1.25rem,2.6vw,2rem)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary to-transparent"
          />

          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-[clamp(1.125rem,1.6vw,1.25rem)] font-semibold text-foreground">
                Creator Starter
              </h3>
              <span className="text-xs font-medium text-primary">Free to start</span>
            </div>

            <div className="mt-4 flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <span className="font-sans text-[clamp(2.125rem,3.6vw,3rem)] font-semibold leading-none tracking-tight tabular-nums text-foreground">
                $0
              </span>
              <span className="text-sm text-muted-foreground">/ month &middot; 0% platform cut</span>
            </div>

            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Publish your payment page, link your Solana wallet, and receive 100% of every USDC
              tip or membership payment.
            </p>

            <ul className="mt-5 space-y-2.5 text-sm text-foreground">
              {STARTER_FEATURES.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <Check aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span className="min-w-0">{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-7">
            <Link
              href="/signup"
              className="inline-flex h-11 min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground shadow-xs transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span>Create Free Page</span>
              <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
            </Link>
          </div>
        </div>
      </ScrollReveal>

      <ScrollReveal delay={0.1} className="min-w-0">
        <div className="flex h-full min-w-0 flex-col justify-between rounded-xl border border-border bg-card p-[clamp(1.25rem,2.6vw,2rem)]">
          <div className="min-w-0">
            <h3 className="text-[clamp(1.125rem,1.6vw,1.25rem)] font-semibold text-foreground">
              Solana network fee
            </h3>
            <div className="mt-4 flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <span className="font-sans text-[clamp(2rem,3.4vw,2.75rem)] font-semibold leading-none tracking-tight tabular-nums text-foreground">
                &lt;$0.01
              </span>
              <span className="text-sm text-muted-foreground">estimated network fee</span>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Paid in SOL by the supporter&apos;s wallet when approving a transfer—never deducted
              from the creator&apos;s USDC tip.
            </p>

            <div className="mt-5 space-y-3 rounded-lg border border-border bg-background/60 p-4 text-xs leading-relaxed text-muted-foreground">
              <p>
                Traditional platforms typically deduct 5% to 10% platform fees plus ~2.9% + $0.30
                card processing and currency conversion surcharges.
              </p>
              <p className="text-foreground">
                With CreatorPay, your supporter approves the exact USDC amount and you keep 100%.
              </p>
            </div>
          </div>

          <div className="mt-7">
            <Link
              href="/how-it-works"
              className="inline-flex h-11 min-h-11 w-full items-center justify-center rounded-lg border border-border bg-background px-5 text-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              See How It Works
            </Link>
          </div>
        </div>
      </ScrollReveal>
    </div>
  );
}
