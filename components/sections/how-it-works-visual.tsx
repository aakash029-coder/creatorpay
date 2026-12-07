"use client";

import { Link2, UserPlus, Wallet } from "lucide-react";
import { ScrollReveal } from "@/components/motion/primitives";

const STEPS = [
  {
    number: "01",
    icon: UserPlus,
    title: "Create your creator page",
    description:
      "Claim your unique /creator/username link, write a short bio, set USDC tip amounts, and verify your Solana wallet.",
    detail: "Ready in under 2 minutes",
  },
  {
    number: "02",
    icon: Link2,
    title: "Share your payment link",
    description:
      "Add your CreatorPay link, QR code, or embeddable support button to your bio, videos, or GitHub README.",
    detail: "Works cleanly on desktop and mobile",
  },
  {
    number: "03",
    icon: Wallet,
    title: "Receive USDC directly into your wallet",
    description:
      "Supporters connect their wallet and explicitly approve each transfer. USDC arrives straight into your wallet.",
    detail: "0% CreatorPay platform fee",
  },
] as const;

export function HowItWorksVisual() {
  return (
    <div className="relative grid grid-cols-1 gap-[clamp(1rem,2vw,1.5rem)] md:grid-cols-3">
      {/* Subtle horizontal step connector on desktop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-11 right-16 left-16 hidden h-px bg-gradient-to-r from-primary/15 via-cyan-400/40 to-primary/15 md:block"
      />

      {STEPS.map((step, index) => {
        const Icon = step.icon;
        return (
          <ScrollReveal key={step.number} delay={index * 0.09} className="min-w-0">
            <div className="relative flex h-full min-w-0 flex-col justify-between rounded-xl border border-border bg-card p-[clamp(1.125rem,2.2vw,1.5rem)] transition-colors hover:border-primary/40">
              <div>
                <div className="mb-5 flex items-center justify-between">
                  <div className="relative z-10 flex h-11 w-11 items-center justify-center rounded-lg border border-primary/30 bg-background text-primary shadow-xs">
                    <Icon aria-hidden="true" className="h-5 w-5" />
                  </div>
                  <span className="text-xs font-medium tabular-nums text-muted-foreground">
                    Step {step.number}
                  </span>
                </div>
                <h3 className="text-lg font-semibold text-foreground">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {step.description}
                </p>
              </div>
              <p className="mt-5 border-t border-border pt-3 text-xs font-medium text-primary">
                {step.detail}
              </p>
            </div>
          </ScrollReveal>
        );
      })}
    </div>
  );
}
