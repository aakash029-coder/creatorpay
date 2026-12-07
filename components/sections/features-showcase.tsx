"use client";

import * as React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { CalendarClock, CheckCircle2, QrCode, ShieldCheck, Wallet } from "lucide-react";
import { ScrollReveal, SPRING_SMOOTH } from "@/components/motion/primitives";
import { cn } from "@/lib/utils";

const COMPARISON_AMOUNTS = [5, 15, 50, 100] as const;

export function FeaturesShowcase() {
  const [tipDollars, setTipDollars] = React.useState<number>(15);
  const reduced = useReducedMotion();

  const legacyFees = Number((tipDollars * 0.079 + 0.3).toFixed(2));
  const legacyNet = Math.max(0, Number((tipDollars - legacyFees).toFixed(2)));
  const legacyKeepPct = Math.round((legacyNet / tipDollars) * 100);

  return (
    <div className="space-y-[clamp(1rem,2vw,1.25rem)]">
      <div className="grid grid-cols-1 gap-[clamp(1rem,2vw,1.25rem)] md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        {/* Tile 1: Interactive Fee Savings Visualizer */}
        <ScrollReveal className="min-w-0">
          <div className="glass-surface flex h-full min-w-0 flex-col justify-between rounded-xl border border-border p-[clamp(1.25rem,2.4vw,1.75rem)]">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-primary">Fee transparency</span>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Compare tip amount">
                  {COMPARISON_AMOUNTS.map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setTipDollars(amt)}
                      className={cn(
                        "min-h-8 rounded-md border px-2.5 text-xs font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        tipDollars === amt
                          ? "border-primary bg-primary/15 text-foreground"
                          : "border-border bg-background/50 text-muted-foreground hover:text-foreground"
                      )}
                    >
                      ${amt}
                    </button>
                  ))}
                </div>
              </div>
              <h3 className="text-xl font-semibold text-foreground">
                Keep 100% of every USDC tip
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Small creator payments lose heavily to fixed card fees and platform commissions.
                CreatorPay charges 0% and sends USDC straight to your wallet.
              </p>
            </div>

            <div className="mt-6 space-y-4 rounded-lg border border-border bg-background/60 p-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                  <span className="font-medium text-foreground">CreatorPay (0% platform cut)</span>
                  <span className="font-semibold tabular-nums text-primary">
                    ${tipDollars.toFixed(2)} USDC received (100%)
                  </span>
                </div>
                <div className="h-3 w-full overflow-hidden rounded-full bg-secondary">
                  <motion.div
                    initial={false}
                    animate={{ width: "100%" }}
                    transition={reduced ? { duration: 0 } : SPRING_SMOOTH}
                    className="h-full rounded-full bg-gradient-to-r from-teal-500 to-cyan-400"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                  <span className="text-muted-foreground">
                    Typical card platform (~7.9% + $0.30)
                  </span>
                  <span className="tabular-nums text-muted-foreground">
                    ${legacyNet.toFixed(2)} received ({legacyKeepPct}%)
                  </span>
                </div>
                <div className="h-3 w-full overflow-hidden rounded-full bg-secondary">
                  <motion.div
                    initial={false}
                    animate={{ width: `${legacyKeepPct}%` }}
                    transition={reduced ? { duration: 0 } : SPRING_SMOOTH}
                    className="h-full rounded-full bg-slate-500/60"
                  />
                </div>
              </div>
            </div>
          </div>
        </ScrollReveal>

        {/* Tile 2: On-Chain Verification Pipeline Visual */}
        <ScrollReveal delay={0.08} className="min-w-0">
          <div className="flex h-full min-w-0 flex-col justify-between rounded-xl border border-border bg-card p-[clamp(1.25rem,2.4vw,1.75rem)]">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
                <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" />
                On-chain verification
              </span>
              <h3 className="text-xl font-semibold text-foreground">
                Server-verified genuine USDC
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Every payment is checked against Solana RPC before your dashboard credits it.
              </p>
            </div>

            <ol className="mt-5 space-y-2.5 text-xs">
              {[
                { label: "Transaction confirmed on Solana", tag: "Finalized" },
                { label: "Circle USDC mint & 6 decimals matched", tag: "Authentic" },
                { label: "Creator destination wallet verified", tag: "Non-custodial" },
                { label: "Signature locked against duplicates", tag: "Atomic" },
              ].map((step) => (
                <li
                  key={step.label}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background/70 px-3 py-2.5"
                >
                  <span className="flex min-w-0 items-center gap-2 text-foreground">
                    <CheckCircle2
                      aria-hidden="true"
                      className="h-3.5 w-3.5 shrink-0 text-primary"
                    />
                    <span className="min-w-0">{step.label}</span>
                  </span>
                  <span className="shrink-0 text-[11px] font-medium text-muted-foreground">
                    {step.tag}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </ScrollReveal>
      </div>

      <div className="grid grid-cols-1 gap-[clamp(1rem,2vw,1.25rem)] sm:grid-cols-2 lg:grid-cols-3">
        {/* Tile 3: Signed-Nonce Wallet Linking */}
        <ScrollReveal delay={0.12} className="min-w-0">
          <div className="flex h-full min-w-0 flex-col justify-between rounded-xl border border-border bg-card p-[clamp(1.25rem,2.2vw,1.5rem)]">
            <div className="space-y-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/12 text-primary">
                <Wallet aria-hidden="true" className="h-4 w-4" />
              </div>
              <h3 className="text-lg font-semibold text-foreground">Signed-nonce wallet proof</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Creators prove wallet ownership with a single-use cryptographic signature—never a
                seed phrase or custody deposit.
              </p>
            </div>
            <div className="mt-4 rounded-md border border-border bg-background/70 px-3 py-2 text-xs text-muted-foreground">
              Works with Phantom, Solflare &amp; Wallet Standard
            </div>
          </div>
        </ScrollReveal>

        {/* Tile 4: Manual Monthly Memberships */}
        <ScrollReveal delay={0.16} className="min-w-0">
          <div className="flex h-full min-w-0 flex-col justify-between rounded-xl border border-border bg-card p-[clamp(1.25rem,2.2vw,1.5rem)]">
            <div className="space-y-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/12 text-primary">
                <CalendarClock aria-hidden="true" className="h-4 w-4" />
              </div>
              <h3 className="text-lg font-semibold text-foreground">Manual monthly memberships</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Offer monthly tiers with clear renewal schedules. Supporters approve every monthly
                payment explicitly in their wallet.
              </p>
            </div>
            <div className="mt-4 rounded-md border border-border bg-background/70 px-3 py-2 text-xs text-muted-foreground">
              Zero hidden auto-debits or token approvals
            </div>
          </div>
        </ScrollReveal>

        {/* Tile 5: QR Codes, CSV & Safe Embeds */}
        <ScrollReveal delay={0.2} className="min-w-0 sm:col-span-2 lg:col-span-1">
          <div className="flex h-full min-w-0 flex-col justify-between rounded-xl border border-border bg-card p-[clamp(1.25rem,2.2vw,1.5rem)]">
            <div className="space-y-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/12 text-primary">
                <QrCode aria-hidden="true" className="h-4 w-4" />
              </div>
              <h3 className="text-lg font-semibold text-foreground">Share links, QR &amp; embeds</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Download printable QR codes, embed support cards on blogs or READMEs, and export
                verified ledger history as CSV.
              </p>
            </div>
            <div className="mt-4 rounded-md border border-border bg-background/70 px-3 py-2 text-xs text-muted-foreground">
              Decimal-safe 6-decimal integer accounting
            </div>
          </div>
        </ScrollReveal>
      </div>
    </div>
  );
}
