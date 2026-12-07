import { formatUsdcFromBaseUnits } from "@/lib/money/usdc";
import { cn } from "@/lib/utils";

interface UsdcAmountProps {
  baseUnits: bigint | number | string | null | undefined;
  className?: string;
  showCurrency?: boolean;
  minimumFractionDigits?: number;
}

export function UsdcAmount({
  baseUnits,
  className,
  showCurrency = true,
  minimumFractionDigits = 2,
}: UsdcAmountProps) {
  const formatted = formatUsdcFromBaseUnits(baseUnits, { minimumFractionDigits });

  if (formatted === "--") {
    return (
      <span className={cn("font-sans tabular-nums text-muted-foreground", className)}>--</span>
    );
  }

  return (
    <span className={cn("font-sans tabular-nums", className)}>
      ${formatted}
      {showCurrency ? (
        <span className="ml-1 text-[0.82em] font-medium text-muted-foreground">USDC</span>
      ) : null}
    </span>
  );
}
