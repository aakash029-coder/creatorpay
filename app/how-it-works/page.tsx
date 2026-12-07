import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, Shield, UserCheck, Wallet } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = {
  title: "How It Works",
  description:
    "See how creators publish a USDC payment link and how supporters approve and verify direct payments on Solana.",
};

const CREATOR_STEPS = [
  "Sign up with your email and claim a unique username slug (/creator/your-name).",
  "Connect your Solana wallet and sign a one-time message to verify ownership.",
  "Set preset USDC tip amounts or optional manual monthly membership tiers.",
  "Share your CreatorPay link or QR code across social profiles and videos.",
];

const SUPPORTER_STEPS = [
  "Open the creator's mobile-friendly payment page and pick a USDC amount.",
  "Connect any Wallet Standard-compatible Solana wallet (Phantom, Solflare, Backpack).",
  "Review the creator's verified public wallet address and exact USDC amount, then approve.",
  "Wait briefly while CreatorPay independently verifies the transaction on Solana and issues a receipt.",
];

export default function HowItWorksPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <div className="max-w-2xl space-y-3">
        <Badge variant="default">End-to-End Flow</Badge>
        <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Simple for creators. Explicit and safe for supporters.
        </h1>
        <p className="text-base text-muted-foreground">
          CreatorPay coordinates the payment page and on-chain verification while funds move
          peer-to-peer on Solana.
        </p>
      </div>

      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-accent text-accent-foreground">
              <UserCheck aria-hidden="true" className="h-5 w-5" />
            </div>
            <CardTitle>For Creators</CardTitle>
            <CardDescription>Go from zero to a verified USDC page in minutes.</CardDescription>
          </CardHeader>
          <CardContent>
            <ol className="space-y-4">
              {CREATOR_STEPS.map((step, i) => (
                <li key={step} className="flex items-start gap-3 text-sm text-foreground">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-secondary font-mono text-xs font-semibold">
                    {i + 1}
                  </span>
                  <span className="pt-0.5 leading-relaxed">{step}</span>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-accent text-accent-foreground">
              <Wallet aria-hidden="true" className="h-5 w-5" />
            </div>
            <CardTitle>For Supporters</CardTitle>
            <CardDescription>Transparent amounts with explicit wallet approval.</CardDescription>
          </CardHeader>
          <CardContent>
            <ol className="space-y-4">
              {SUPPORTER_STEPS.map((step, i) => (
                <li key={step} className="flex items-start gap-3 text-sm text-foreground">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-secondary font-mono text-xs font-semibold">
                    {i + 1}
                  </span>
                  <span className="pt-0.5 leading-relaxed">{step}</span>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-8 border-primary/20">
        <CardHeader>
          <div className="flex items-center gap-2 text-primary">
            <Shield aria-hidden="true" className="h-5 w-5" />
            <CardTitle>What happens behind the scenes during verification</CardTitle>
          </div>
          <CardDescription>
            CreatorPay never trusts a browser &ldquo;success&rdquo; callback alone.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          {[
            "Confirms transaction succeeded on Solana (err === null)",
            "Verifies the official USDC mint address (rejecting fake tokens)",
            "Confirms destination belongs to the creator's server-verified wallet",
            "Locks the signature atomically so no transaction can be credited twice",
          ].map((check) => (
            <div
              key={check}
              className="flex items-center gap-2.5 rounded-lg border border-border bg-background p-3 text-sm text-foreground"
            >
              <Check aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />
              <span>{check}</span>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="mt-10 flex flex-wrap gap-3">
        <Link
          href="/signup"
          className="inline-flex h-11 min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Create your free page
          <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </Link>
        <Link
          href="/faq"
          className="inline-flex h-11 min-h-11 items-center justify-center rounded-lg border border-border bg-card px-6 text-sm font-medium text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Read FAQs
        </Link>
      </div>
    </div>
  );
}
