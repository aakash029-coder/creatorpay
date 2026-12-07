"use client";

import * as React from "react";
import { Check, ExternalLink, ShieldCheck, Sparkles, Wallet } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { UsdcAmount } from "@/components/shared/usdc-amount";
import { SAMPLE_CREATOR_PREVIEW } from "@/lib/demo/sample-data";
import { shortenAddress } from "@/lib/money/usdc";
import { cn } from "@/lib/utils";

export function CreatorPreviewCard() {
  const creator = SAMPLE_CREATOR_PREVIEW;
  const [selectedTipId, setSelectedTipId] = React.useState(creator.tipOptions[1]?.id ?? "tip-10");
  const [previewNote, setPreviewNote] = React.useState<string | null>(null);

  const selectedTip =
    creator.tipOptions.find((t) => t.id === selectedTipId) ?? creator.tipOptions[0];

  return (
    <Card className="overflow-hidden border-border shadow-sm">
      <div className="flex items-center justify-between border-b border-border bg-secondary/60 px-4 py-2.5">
        <span className="font-mono text-xs text-muted-foreground">
          creatorpay.app/creator/{creator.username}
        </span>
        <Badge variant="warning">
          <Sparkles aria-hidden="true" className="h-3 w-3" />
          Demo Preview
        </Badge>
      </div>

      <CardHeader className="space-y-3 pb-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              aria-hidden="true"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/15 text-base font-bold text-primary"
            >
              ML
            </div>
            <div>
              <CardTitle>{creator.displayName}</CardTitle>
              <CardDescription>{creator.category}</CardDescription>
            </div>
          </div>
          <Badge variant="success">
            <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" />
            Verified Wallet
          </Badge>
        </div>

        <p className="text-sm leading-relaxed text-muted-foreground">{creator.bio}</p>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-secondary/40 px-3 py-2 text-xs">
          <span className="text-muted-foreground">Destination wallet</span>
          <span className="font-mono tabular-nums font-medium text-foreground">
            {shortenAddress(creator.walletAddress, 6)}
          </span>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div>
          <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Select USDC tip (sample)
          </p>
          <div className="grid grid-cols-3 gap-2">
            {creator.tipOptions.map((tip) => {
              const active = tip.id === selectedTipId;
              return (
                <button
                  key={tip.id}
                  type="button"
                  onClick={() => {
                    setSelectedTipId(tip.id);
                    setPreviewNote(null);
                  }}
                  className={cn(
                    "flex min-h-14 flex-col items-center justify-center rounded-lg border px-2 py-2 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "border-primary bg-accent text-accent-foreground"
                      : "border-border bg-card text-foreground hover:bg-secondary/60"
                  )}
                >
                  <UsdcAmount
                    baseUnits={tip.amountBaseUnits}
                    showCurrency={false}
                    minimumFractionDigits={0}
                    className="text-sm font-semibold"
                  />
                  <span className="mt-0.5 text-[11px] text-muted-foreground">{tip.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-lg border border-border bg-secondary/30 p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-foreground">
              {creator.memberships[0]?.name ?? "Supporter Tier"}
            </span>
            <UsdcAmount
              baseUnits={creator.memberships[0]?.monthlyAmountBaseUnits ?? 8_000_000n}
              minimumFractionDigits={0}
              className="text-xs font-semibold"
            />
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Manual monthly renewal — explicit wallet approval required each month.
          </p>
        </div>

        <Button
          className="w-full"
          size="lg"
          onClick={() =>
            setPreviewNote(
              `Preview only: in Week 4, clicking here opens your Solana wallet to approve a ${
                selectedTip ? `$${Number(selectedTip.amountBaseUnits) / 1_000_000}` : ""
              } USDC TransferChecked payment directly to Maya Lin.`
            )
          }
        >
          <Wallet aria-hidden="true" className="h-4 w-4" />
          Preview support ({selectedTip ? `$${Number(selectedTip.amountBaseUnits) / 1_000_000} USDC` : "USDC"})
        </Button>

        {previewNote ? (
          <div
            role="status"
            className="flex items-start gap-2 rounded-lg border border-primary/30 bg-accent/60 p-3 text-xs text-accent-foreground"
          >
            <Check aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{previewNote}</span>
          </div>
        ) : (
          <p className="flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
            <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
            Sample preview only — no real wallet transaction occurs here yet.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
