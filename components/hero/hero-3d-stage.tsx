"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { CheckCircle2, Loader2, ShieldCheck, Sparkles, Wallet } from "lucide-react";
import { UsdcAmount } from "@/components/shared/usdc-amount";
import { SPRING_SNAPPY, SPRING_SMOOTH, TiltSurface } from "@/components/motion/primitives";
import { UsdcCoin3D } from "@/components/hero/usdc-coin-3d";
import { cn } from "@/lib/utils";

/**
 * Hero 3D Stage Entrance Storyboard (times from mount)
 *    0ms   Orbital light arcs + midnight halo fade in
 *  100ms   Center 3D floating payment card springs into view
 *  240ms   3D USDC coins settle into foreground/midground depth
 *  360ms   Translucent feature chips reveal cleanly
 */
const HERO_TIMING = {
  orbitDelay: 0,
  cardDelay: 0.1,
  coinsDelay: 0.24,
  chipsDelay: 0.36,
} as const;

const TIP_AMOUNTS = [5_000_000n, 10_000_000n, 25_000_000n] as const;

export function Hero3DStage() {
  const reduced = useReducedMotion();
  const [selectedAmount, setSelectedAmount] = React.useState<bigint>(10_000_000n);
  const [txPhase, setTxPhase] = React.useState<"idle" | "verifying" | "confirmed">("idle");

  React.useEffect(() => {
    if (txPhase !== "verifying") return;
    const timer = window.setTimeout(() => {
      setTxPhase("confirmed");
    }, 900);
    return () => window.clearTimeout(timer);
  }, [txPhase]);

  const usdWhole = Number(selectedAmount / 1_000_000n);

  return (
    <div className="relative mx-auto flex w-full max-w-[min(100%,440px)] min-w-0 items-center justify-center py-4 sm:py-8">
      {/* Subtle orbital light arcs (desktop/tablet visual depth) */}
      <motion.svg
        aria-hidden="true"
        initial={reduced ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.8, delay: HERO_TIMING.orbitDelay }}
        viewBox="0 0 460 440"
        fill="none"
        className="pointer-events-none absolute inset-0 hidden h-full w-full lg:block"
      >
        <defs>
          <linearGradient id="cp-arc-teal" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.45" />
            <stop offset="55%" stopColor="#14b8a6" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0.3" />
          </linearGradient>
        </defs>
        <ellipse
          cx="230"
          cy="220"
          rx="208"
          ry="136"
          transform="rotate(-14 230 220)"
          stroke="url(#cp-arc-teal)"
          strokeWidth="1"
          strokeDasharray="6 8"
        />
        <ellipse
          cx="230"
          cy="220"
          rx="172"
          ry="178"
          transform="rotate(22 230 220)"
          stroke="rgba(148, 163, 184, 0.16)"
          strokeWidth="1"
        />
        <circle cx="62" cy="148" r="2.5" fill="#22d3ee" opacity="0.7" />
        <circle cx="404" cy="276" r="2" fill="#a78bfa" opacity="0.65" />
        <circle cx="348" cy="58" r="2" fill="#14b8a6" opacity="0.75" />
      </motion.svg>

      {/* Floating 3D USDC Coins (only on roomy screens to avoid crowding intermediate widths) */}
      <div className="pointer-events-none absolute -top-1 right-1 z-20 hidden lg:block">
        <UsdcCoin3D size={58} delay={HERO_TIMING.coinsDelay} duration={5.8} tiltDeg={16} />
      </div>
      <div className="pointer-events-none absolute bottom-3 left-0 z-20 hidden lg:block">
        <UsdcCoin3D size={46} delay={HERO_TIMING.coinsDelay + 0.15} duration={7.2} tiltDeg={14} />
      </div>

      {/* Floating translucent chip: Top-left */}
      <motion.div
        initial={reduced ? false : { opacity: 0, y: 12, x: -8 }}
        animate={{ opacity: 1, y: 0, x: 0 }}
        transition={reduced ? { duration: 0 } : { ...SPRING_SMOOTH, delay: HERO_TIMING.chipsDelay }}
        className="glass-surface pointer-events-none absolute top-0 left-0 z-20 hidden items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground shadow-lg lg:flex"
      >
        <span className="h-2 w-2 rounded-full bg-emerald-400" />
        <span>0% platform fee &middot; Direct to wallet</span>
      </motion.div>

      {/* Floating translucent chip: Bottom-right */}
      <motion.div
        initial={reduced ? false : { opacity: 0, y: -10, x: 8 }}
        animate={{ opacity: 1, y: 0, x: 0 }}
        transition={
          reduced ? { duration: 0 } : { ...SPRING_SMOOTH, delay: HERO_TIMING.chipsDelay + 0.1 }
        }
        className="glass-surface pointer-events-none absolute right-0 bottom-0 z-20 hidden items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground shadow-lg lg:flex"
      >
        <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5 text-cyan-400" />
        <span>Official USDC mint verified</span>
      </motion.div>

      {/* Center 3D Interactive Payment Card */}
      <motion.div
        initial={reduced ? false : { opacity: 0, y: 20, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={reduced ? { duration: 0 } : { ...SPRING_SMOOTH, delay: HERO_TIMING.cardDelay }}
        className="relative z-10 w-full max-w-[min(100%,380px)] min-w-0"
      >
        <TiltSurface maxTilt={6}>
          <div className="glass-surface relative min-w-0 overflow-hidden rounded-xl border border-border p-[clamp(1.125rem,2.4vw,1.5rem)]">
            {/* Subtle top cyan edge reflection */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/60 to-transparent"
            />

            {/* Creator identity row */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-teal-500 to-cyan-600 text-sm font-semibold text-white shadow-sm">
                  CS
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">Creator Studio</p>
                  <p className="text-xs text-muted-foreground">creatorpay.app/creator/studio</p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/25 bg-emerald-500/10 px-2 py-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-300">
                <ShieldCheck aria-hidden="true" className="h-3 w-3" />
                Verified
              </span>
            </div>

            {/* Interactive amount selector */}
            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground">
                <span className="font-medium">Choose support amount</span>
                <span>USDC on Solana</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {TIP_AMOUNTS.map((amount) => {
                  const active = selectedAmount === amount;
                  return (
                    <button
                      key={amount.toString()}
                      type="button"
                      onClick={() => {
                        setSelectedAmount(amount);
                        setTxPhase("idle");
                      }}
                      className={cn(
                        "relative flex min-h-12 items-center justify-center rounded-lg border px-2 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        active
                          ? "border-primary bg-primary/15 text-foreground shadow-xs"
                          : "border-border bg-background/50 text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                      )}
                    >
                      <UsdcAmount
                        baseUnits={amount}
                        showCurrency={false}
                        minimumFractionDigits={0}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Transparent fee breakdown */}
            <div className="mt-4 space-y-2 rounded-lg border border-border bg-background/60 p-3.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">CreatorPay fee</span>
                <span className="font-medium tabular-nums text-foreground">$0.00 (0%)</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Est. network fee</span>
                <span className="tabular-nums text-muted-foreground">&lt;$0.01</span>
              </div>
              <div className="flex items-center justify-between border-t border-border pt-2">
                <span className="font-medium text-foreground">Sent to creator wallet</span>
                <UsdcAmount
                  baseUnits={selectedAmount}
                  className="text-sm font-semibold text-primary"
                />
              </div>
            </div>

            {/* Interactive support CTA + confirmation feedback */}
            <div className="mt-4">
              <AnimatePresence mode="wait">
                {txPhase === "confirmed" ? (
                  <motion.div
                    key="confirmed"
                    initial={reduced ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduced ? undefined : { opacity: 0, y: -6 }}
                    transition={SPRING_SNAPPY}
                    className="space-y-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2 text-emerald-700 dark:text-emerald-300">
                      <span className="inline-flex items-center gap-1.5 font-semibold">
                        <CheckCircle2 aria-hidden="true" className="h-4 w-4" />
                        Interactive preview confirmed (${usdWhole}.00 USDC)
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      In live checkout, your wallet signs SPL TransferChecked and the server verifies
                      the on-chain receipt.
                    </p>
                    <button
                      type="button"
                      onClick={() => setTxPhase("idle")}
                      className="text-[11px] font-medium text-primary underline-offset-2 hover:underline"
                    >
                      Reset preview
                    </button>
                  </motion.div>
                ) : (
                  <motion.button
                    key="button"
                    type="button"
                    disabled={txPhase === "verifying"}
                    onClick={() => setTxPhase("verifying")}
                    whileTap={reduced ? undefined : { scale: 0.985 }}
                    className="inline-flex h-11 min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground shadow-xs transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-75"
                  >
                    {txPhase === "verifying" ? (
                      <>
                        <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                        <span>Simulating preview verification...</span>
                      </>
                    ) : (
                      <>
                        <Wallet aria-hidden="true" className="h-4 w-4" />
                        <span>Preview Send ${usdWhole} USDC</span>
                      </>
                    )}
                  </motion.button>
                )}
              </AnimatePresence>

              <p className="mt-2.5 flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
                <Sparkles aria-hidden="true" className="h-3 w-3 text-primary" />
                Interactive card preview — connect a wallet on any creator page
              </p>
            </div>
          </div>
        </TiltSurface>
      </motion.div>
    </div>
  );
}
