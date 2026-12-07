"use client";

import * as React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { UsdcAmount } from "@/components/shared/usdc-amount";
import type { SampleEarningsPoint } from "@/lib/demo/sample-data";
import { formatUsdcFromBaseUnits } from "@/lib/money/usdc";

export function EarningsChart({ series }: { series: SampleEarningsPoint[] }) {
  const [selectedDay, setSelectedDay] = React.useState<string | null>(null);

  const maxAmount = series.reduce(
    (max, item) => (item.amountBaseUnits > max ? item.amountBaseUnits : max),
    1_000_000n
  );

  const activePoint =
    series.find((item) => item.day === selectedDay) ?? series[series.length - 1] ?? null;

  return (
    <Card>
      <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>7-Day Verified Volume (Sample)</CardTitle>
          <CardDescription>
            Demo USDC totals calculated with exact integer base-unit math.
          </CardDescription>
        </div>
        {activePoint ? (
          <Badge variant="secondary" className="w-fit font-mono tabular-nums">
            {activePoint.day}: ${formatUsdcFromBaseUnits(activePoint.amountBaseUnits)} USDC
          </Badge>
        ) : null}
      </CardHeader>

      <CardContent>
        {series.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
            Verified daily USDC earnings will chart here once your first payment confirms on Solana.
          </p>
        ) : (
          <>
            <div
              role="region"
              aria-label="7-day sample USDC earnings chart"
              className="grid grid-cols-7 items-end gap-2 sm:gap-3"
            >
              {series.map((point) => {
                const heightPercent = Math.max(
                  10,
                  Number((point.amountBaseUnits * 100n) / maxAmount)
                );
                const isSelected = point.day === activePoint?.day;

                return (
                  <div key={point.day} className="flex flex-col items-center gap-2">
                    <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                      ${formatUsdcFromBaseUnits(point.amountBaseUnits, { minimumFractionDigits: 0 })}
                    </span>
                    <div className="flex h-36 w-full items-end rounded-lg bg-secondary/40 p-1">
                      <button
                        type="button"
                        onClick={() => setSelectedDay(point.day)}
                        aria-label={`${point.day}: $${formatUsdcFromBaseUnits(
                          point.amountBaseUnits
                        )} USDC`}
                        style={{ height: `${heightPercent}%` }}
                        className={`w-full rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                          isSelected ? "bg-primary" : "bg-primary/65 hover:bg-primary/85"
                        }`}
                      />
                    </div>
                    <span className="text-xs font-medium text-muted-foreground">{point.day}</span>
                  </div>
                );
              })}
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-xs text-muted-foreground">
              <span>Sample data only — excludes pending/failed attempts</span>
              <UsdcAmount
                baseUnits={series.reduce((sum, p) => sum + p.amountBaseUnits, 0n)}
                className="text-xs font-semibold text-foreground"
              />
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
