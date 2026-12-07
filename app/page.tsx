import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Code2,
  Globe,
  Layers,
  Lock,
  Palette,
  PenTool,
  ShieldCheck,
  Sparkles,
  Wallet,
  Zap,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CreatorPreviewCard } from "@/components/creator/creator-preview-card";

const HOW_IT_WORKS = [
  {
    step: "01",
    title: "Create your page",
    description:
      "Claim your unique creator slug, add your bio and social links, and set preset USDC tip amounts or manual membership tiers.",
  },
  {
    step: "02",
    title: "Link your Solana wallet",
    description:
      "Connect Phantom, Solflare, or any Wallet Standard wallet and sign a one-time message to prove ownership—never share private keys.",
  },
  {
    step: "03",
    title: "Share one clean link",
    description:
      "Add your link or QR code to X, YouTube, GitHub, or your newsletter. Supporters approve direct USDC transfers right from their wallet.",
  },
];

const USE_CASES = [
  {
    icon: Code2,
    title: "Open-source developers",
    description: "Accept direct USDC sponsorships in GitHub READMEs without card processing cuts.",
  },
  {
    icon: Palette,
    title: "Digital artists & illustrators",
    description: "Offer preset tip jars and manual monthly sketchbook memberships on mobile.",
  },
  {
    icon: PenTool,
    title: "Writers & educators",
    description: "Receive borderless reader support in stable USD value across global audiences.",
  },
  {
    icon: Globe,
    title: "Indie freelancers",
    description: "Share a clean, verified payment page with clients and community supporters.",
  },
];

const BENEFITS = [
  "0% CreatorPay platform fee in the open-source MVP",
  "Direct wallet-to-wallet settlement in genuine USDC",
  "Server-side on-chain verification before dashboard credit",
  "Mobile-first supporter checkout with Wallet Standard",
  "Manual monthly memberships with explicit supporter approval",
  "No custom smart contracts or speculative token required",
];

const FAQS = [
  {
    q: "Does CreatorPay ever hold my money?",
    a: "No. Every payment moves directly from your supporter's Solana wallet to your own verified Solana wallet using standard SPL Token TransferChecked.",
  },
  {
    q: "Are monthly memberships auto-charged?",
    a: "No. In the MVP, supporters explicitly approve every payment and renewal in their wallet. There are zero hidden recurring authorizations.",
  },
  {
    q: "What network is live right now?",
    a: "Week 1 launches the product foundation and public website in Demo Mode. Live Solana Devnet USDC payments and server verification are scheduled for Weeks 3–4 before Mainnet review.",
  },
];

export default function HomePage() {
  return (
    <div>
      {/* Hero Section */}
      <section className="border-b border-border bg-card">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:py-24">
          <div className="space-y-6 lg:col-span-7">
            <Badge variant="default">
              <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
              Non-custodial USDC support on Solana
            </Badge>

            <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
              Your audience. Your money. One link.
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Accept direct USDC support from your audience with a simple creator payment page
              powered by Solana.
            </p>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                href="/signup"
                className="inline-flex h-11 min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-base font-medium text-primary-foreground shadow-xs transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Create your free page
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Link>
              <Link
                href="/how-it-works"
                className="inline-flex h-11 min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-background px-6 text-base font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                See how it works
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck aria-hidden="true" className="h-4 w-4 text-primary" />
                100% non-custodial
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Zap aria-hidden="true" className="h-4 w-4 text-primary" />
                Genuine USDC only
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Lock aria-hidden="true" className="h-4 w-4 text-primary" />
                Zero private keys stored
              </span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <CreatorPreviewCard />
          </div>
        </div>
      </section>

      {/* Clear Product Explanation */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="grid gap-6 md:grid-cols-3">
          <Card>
            <CardHeader>
              <Wallet aria-hidden="true" className="mb-2 h-6 w-6 text-primary" />
              <CardTitle>Direct to your wallet</CardTitle>
              <CardDescription>
                Supporters send USDC straight from their wallet to yours. No holding periods,
                payout thresholds, or intermediary custody.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <ShieldCheck aria-hidden="true" className="mb-2 h-6 w-6 text-primary" />
              <CardTitle>Independently verified</CardTitle>
              <CardDescription>
                Every transaction signature is checked server-side against Solana RPC for the
                official USDC mint, exact recipient, and amount.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <Layers aria-hidden="true" className="mb-2 h-6 w-6 text-primary" />
              <CardTitle>Zero website setup</CardTitle>
              <CardDescription>
                Skip building custom checkouts or writing smart contracts. Customize your link,
                presets, and tiers in minutes.
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      </section>

      {/* How It Works */}
      <section className="border-y border-border bg-card">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="mb-10 max-w-2xl">
            <h2 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              How CreatorPay works
            </h2>
            <p className="mt-2 text-sm text-muted-foreground sm:text-base">
              Three straightforward steps for creators—and a clean, explicit wallet approval for
              supporters.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {HOW_IT_WORKS.map((item) => (
              <Card key={item.step} className="bg-background">
                <CardHeader>
                  <span className="font-mono text-xs font-semibold text-primary">
                    STEP {item.step}
                  </span>
                  <CardTitle className="mt-1">{item.title}</CardTitle>
                  <CardDescription className="pt-1 leading-relaxed">
                    {item.description}
                  </CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Supported Use Cases & Creator Benefits */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                Built for independent creators everywhere
              </h2>
              <p className="mt-2 text-sm text-muted-foreground sm:text-base">
                Designed for global builders and creatives whose audiences want simple, transparent
                USDC support.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {USE_CASES.map((uc) => {
                const Icon = uc.icon;
                return (
                  <Card key={uc.title}>
                    <CardHeader>
                      <Icon aria-hidden="true" className="mb-1.5 h-5 w-5 text-primary" />
                      <CardTitle className="text-base">{uc.title}</CardTitle>
                      <CardDescription>{uc.description}</CardDescription>
                    </CardHeader>
                  </Card>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5">
            <Card className="h-full border-primary/20 bg-card">
              <CardHeader>
                <Badge variant="default" className="w-fit">
                  Benefits &amp; Transparency
                </Badge>
                <CardTitle className="mt-2 text-xl">
                  Why creators choose CreatorPay
                </CardTitle>
                <CardDescription>
                  Honest, verifiable infrastructure instead of black-box payment intermediaries.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3">
                  {BENEFITS.map((benefit) => (
                    <li key={benefit} className="flex items-start gap-2.5 text-sm text-foreground">
                      <CheckCircle2
                        aria-hidden="true"
                        className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                      />
                      <span>{benefit}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Security & Pricing Band */}
      <section className="border-y border-border bg-card">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-16 sm:px-6 lg:grid-cols-2">
          <Card className="bg-background">
            <CardHeader>
              <Badge variant="success" className="w-fit">
                Security First
              </Badge>
              <CardTitle className="mt-2 text-xl">Security &amp; transparency by design</CardTitle>
              <CardDescription className="leading-relaxed">
                CreatorPay validates official Solana USDC mint addresses, rejects look-alike tokens,
                prevents duplicate signature credits atomically, and enforces strict database Row
                Level Security.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link
                href="/about"
                className="text-sm font-medium text-primary underline-offset-4 hover:underline"
              >
                Read our security principles &rarr;
              </Link>
            </CardContent>
          </Card>

          <Card className="bg-background">
            <CardHeader>
              <Badge variant="secondary" className="w-fit">
                Transparent Pricing
              </Badge>
              <CardTitle className="mt-2 text-xl">Free to start. 0% platform cut.</CardTitle>
              <CardDescription className="leading-relaxed">
                Launch your creator payment page for free. Supporters only pay standard Solana
                network transaction fees (typically a fraction of a cent).
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link
                href="/pricing"
                className="text-sm font-medium text-primary underline-offset-4 hover:underline"
              >
                Compare pricing &amp; fee details &rarr;
              </Link>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* FAQ Preview + Final CTA */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              Frequently asked questions
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Straight answers on custody, memberships, and current build status.
            </p>
          </div>
          <Link
            href="/faq"
            className="text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            View all FAQs &rarr;
          </Link>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {FAQS.map((item) => (
            <Card key={item.q}>
              <CardHeader>
                <CardTitle className="text-base">{item.q}</CardTitle>
                <CardDescription className="pt-1 leading-relaxed">{item.a}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>

        <Card className="mt-12 border-primary/25 bg-accent/40">
          <CardContent className="flex flex-col items-start justify-between gap-6 p-8 sm:flex-row sm:items-center">
            <div>
              <h3 className="text-xl font-semibold text-foreground">
                Ready to share your CreatorPay link?
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Reserve your creator handle and preview your setup in minutes.
              </p>
            </div>
            <Link
              href="/signup"
              className="inline-flex h-11 min-h-11 shrink-0 items-center justify-center rounded-lg bg-primary px-6 text-sm font-medium text-primary-foreground shadow-xs transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Create your free page
            </Link>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
