import type { Metadata } from "next";
import Link from "next/link";
import { Check } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = {
  title: "Pricing",
  description: "CreatorPay pricing: free to start with 0% CreatorPay platform fee in the MVP.",
};

export default function PricingPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
      <div className="max-w-2xl space-y-3">
        <Badge variant="default">Pricing</Badge>
        <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Simple, honest pricing
        </h1>
        <p className="text-base text-muted-foreground">
          CreatorPay is free to start and takes 0% of your USDC payments during the MVP.
        </p>
      </div>

      <div className="mt-10 grid gap-6 md:grid-cols-2">
        <Card className="border-primary/40">
          <CardHeader>
            <Badge variant="success" className="w-fit">
              Available in MVP
            </Badge>
            <CardTitle className="mt-2 text-2xl">Creator Starter</CardTitle>
            <div className="pt-2 font-mono text-3xl font-bold tabular-nums text-foreground">
              $0 <span className="text-sm font-normal text-muted-foreground">/ month · 0% cut</span>
            </div>
            <CardDescription>
              Everything needed to launch your public USDC page and verify payments.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <ul className="space-y-2.5 text-sm text-foreground">
              {[
                "Custom /creator/username payment page",
                "Preset & custom USDC tip configuration",
                "Manual monthly membership tiers",
                "Verified payment dashboard & CSV export",
                "Downloadable QR code & safe embed widget",
              ].map((item) => (
                <li key={item} className="flex items-center gap-2.5">
                  <Check aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <Link
              href="/signup"
              className="inline-flex h-10 min-h-10 w-full items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Create free page
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <Badge variant="secondary" className="w-fit">
              Solana Network Fees
            </Badge>
            <CardTitle className="mt-2 text-2xl">What supporters pay</CardTitle>
            <div className="pt-2 font-mono text-3xl font-bold tabular-nums text-foreground">
              &lt;$0.01 <span className="text-sm font-normal text-muted-foreground">est. gas</span>
            </div>
            <CardDescription>
              Standard Solana network fees paid in SOL by the supporter&apos;s wallet when signing a
              transfer.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm leading-relaxed text-muted-foreground">
            <p>
              Unlike legacy card-based creator platforms that combine 5%–10% platform cuts with
              ~2.9% + $0.30 processing and cross-border FX surcharges, CreatorPay routes 100% of
              the USDC tip amount straight to your wallet.
            </p>
            <p>
              Optional future Pro features (such as custom domains) will always be optional—your
              core payment page remains non-custodial.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
