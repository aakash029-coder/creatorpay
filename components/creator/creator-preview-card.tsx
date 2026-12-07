"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { UsdcAmount } from "@/components/shared/usdc-amount";
import { cn } from "@/lib/utils";

const SAMPLE_AMOUNTS = [5_000_000n, 10_000_000n, 25_000_000n] as const;

export function CreatorPreviewCard() {
  const [selectedAmount, setSelectedAmount] = React.useState<bigint>(10_000_000n);

  return (
    <Card className="border-border shadow-sm">
      <CardHeader className="border-b border-border pb-4">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-base font-semibold">Direct USDC Payout Breakdown</CardTitle>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-primary">
            <ShieldCheck aria-hidden="true" className="h-4 w-4" />
            Non-custodial
          </span>
        </div>
        <CardDescription>
          Select an example tip amount to see how much reaches your Solana wallet.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5 pt-5">
        <div>
          <p className="mb-2 text-xs font-medium text-muted-foreground">Choose sample amount</p>
          <div className="grid grid-cols-3 gap-2.5">
            {SAMPLE_AMOUNTS.map((amount) => {
              const active = selectedAmount === amount;
              return (
                <button
                  key={amount.toString()}
                  type="button"
                  onClick={() => setSelectedAmount(amount)}
                  className={cn(
                    "flex min-h-12 items-center justify-center rounded-md border px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "border-primary bg-accent text-accent-foreground"
                      : "border-border bg-background text-foreground hover:bg-secondary/60"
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

        <div className="space-y-2.5 rounded-md border border-border bg-secondary/35 p-4 text-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Supporter sends</span>
            <UsdcAmount baseUnits={selectedAmount} className="font-medium text-foreground" />
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">CreatorPay platform fee</span>
            <span className="tabular-nums font-medium text-foreground">$0.00 (0%)</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Estimated Solana network fee</span>
            <span className="tabular-nums text-muted-foreground">&lt;$0.01 (paid by sender)</span>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-border pt-2.5">
            <span className="font-medium text-foreground">Sent to creator wallet</span>
            <UsdcAmount
              baseUnits={selectedAmount}
              className="text-base font-semibold text-primary"
            />
          </div>
        </div>

        <Link
          href="/signup"
          className="inline-flex h-11 min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground shadow-xs transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span>Create Payment Page</span>
          <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </Link>
      </CardContent>
    </Card>
  );
}
