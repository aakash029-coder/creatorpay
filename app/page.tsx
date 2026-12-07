import Link from "next/link";
import { ArrowRight, Lock, ShieldCheck, Wallet } from "lucide-react";
import { Hero3DStage } from "@/components/hero/hero-3d-stage";
import { FeaturesShowcase } from "@/components/sections/features-showcase";
import { HowItWorksVisual } from "@/components/sections/how-it-works-visual";
import { PricingSpotlight } from "@/components/sections/pricing-spotlight";
import { FaqAccordion } from "@/components/sections/faq-accordion";

export default function HomePage() {
  return (
    <div>
      {/* Hero Section: Strategic Midnight Lighting + 3D Floating Payment Card */}
      <section className="hero-atmosphere relative overflow-hidden border-b border-border">
        <div aria-hidden="true" className="subtle-grid pointer-events-none absolute inset-0" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-[clamp(1.75rem,4vw,3rem)] px-[clamp(1rem,3vw,1.5rem)] py-[clamp(2.5rem,5.5vw,5.5rem)] md:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
          <div className="min-w-0 space-y-6">
            <p className="inline-flex items-center gap-2 text-xs font-medium tracking-wide text-primary sm:text-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
              Non-custodial USDC support on Solana
            </p>

            <h1 className="text-[clamp(2.125rem,4.3vw,3.35rem)] font-semibold leading-[1.08] tracking-tight text-foreground">
              Your audience.
              <br />
              Your money.
              <br />
              <span className="bg-gradient-to-r from-teal-700 via-teal-600 to-cyan-600 bg-clip-text text-transparent dark:from-teal-300 dark:via-cyan-300 dark:to-violet-300">
                One link.
              </span>
            </h1>

            <p className="max-w-lg text-[clamp(0.95rem,1.4vw,1.125rem)] leading-relaxed text-muted-foreground">
              Let your audience support your work with direct USDC payments on Solana.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/signup"
                className="inline-flex h-11 min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-6"
              >
                <span>Create your free page</span>
                <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
              </Link>
              <Link
                href="/how-it-works"
                className="inline-flex h-11 min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-card/80 px-5 text-sm font-medium text-foreground backdrop-blur-xs transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-6"
              >
                See how it works
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs font-medium text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Wallet aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />
                Direct to your wallet
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />
                Verified genuine USDC
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Lock aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />
                Zero private keys stored
              </span>
            </div>
          </div>

          <div className="min-w-0">
            <Hero3DStage />
          </div>
        </div>
      </section>

      {/* Interactive Features Showcase */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
        <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-primary">Architecture &amp; Capabilities</p>
            <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              Built for direct creator economics
            </h2>
            <p className="mt-2 text-sm text-muted-foreground sm:text-base">
              Keep 100% of your USDC payments with independent on-chain verification and zero
              platform custody.
            </p>
          </div>
          <Link
            href="/features"
            className="text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            Explore all features &rarr;
          </Link>
        </div>

        <FeaturesShowcase />
      </section>

      {/* 3-Step Visual Explanation */}
      <section className="border-y border-border bg-card/40">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
          <div className="mb-10 max-w-2xl">
            <p className="text-xs font-medium text-primary">How it works</p>
            <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              From setup to direct USDC payouts in three steps
            </h2>
            <p className="mt-2 text-sm text-muted-foreground sm:text-base">
              No website builder, merchant account, or custom smart contracts required.
            </p>
          </div>

          <HowItWorksVisual />
        </div>
      </section>

      {/* Editorial Pricing Spotlight */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
        <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-primary">Pricing</p>
            <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              Simple, transparent pricing
            </h2>
            <p className="mt-2 text-sm text-muted-foreground sm:text-base">
              CreatorPay is free to start and takes 0% of the USDC your audience sends you.
            </p>
          </div>
          <Link
            href="/pricing"
            className="text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            Full pricing details &rarr;
          </Link>
        </div>

        <PricingSpotlight />
      </section>

      {/* Refined Interactive FAQ Accordion + Closing CTA */}
      <section className="border-t border-border bg-card/40">
        <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:py-20">
          <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-medium text-primary">FAQ</p>
              <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                Common questions, clear answers
              </h2>
            </div>
            <Link
              href="/faq"
              className="text-sm font-medium text-primary underline-offset-4 hover:underline"
            >
              View all FAQs &rarr;
            </Link>
          </div>

          <FaqAccordion defaultOpenIndex={0} />

          <div className="glass-surface mt-14 flex flex-col items-start justify-between gap-6 rounded-xl border border-border p-8 sm:flex-row sm:items-center">
            <div>
              <h3 className="text-xl font-semibold text-foreground">
                Ready to share your CreatorPay link?
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Claim your creator handle, link your Solana wallet, and start accepting USDC.
              </p>
            </div>
            <Link
              href="/signup"
              className="inline-flex h-11 min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-sm font-medium text-primary-foreground shadow-xs transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span>Create Free Page</span>
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
