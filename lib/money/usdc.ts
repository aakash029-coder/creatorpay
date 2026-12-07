export const USDC_DECIMALS = 6;
export const USDC_BASE_UNIT = 1_000_000n;

/**
 * Official USDC mint addresses (never accept arbitrary tokens named "USDC").
 */
export const OFFICIAL_USDC_MINTS = {
  "solana:devnet": "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU",
  "solana:mainnet": "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
} as const;

/**
 * Parses a decimal USDC string (e.g. "5", "12.50", "0.25") into exact integer base units (bigint).
 * Rejects negative numbers, NaN, scientific notation, and more than 6 fractional digits.
 */
export function parseUsdcToBaseUnits(input: string): bigint {
  const trimmed = input.trim();
  if (!/^\d+(\.\d{1,6})?$/.test(trimmed)) {
    throw new Error("Invalid USDC amount. Enter a positive decimal with up to 6 decimal places.");
  }

  const [wholePart = "0", fracPart = ""] = trimmed.split(".");
  const paddedFrac = fracPart.padEnd(USDC_DECIMALS, "0");
  return BigInt(wholePart) * USDC_BASE_UNIT + BigInt(paddedFrac);
}

/**
 * Converts exact integer base units into a clean fixed-or-trimmed decimal string (no floats).
 */
export function formatUsdcFromBaseUnits(
  baseUnits: bigint | number | string | null | undefined,
  options: { minimumFractionDigits?: number; maximumFractionDigits?: number } = {}
): string {
  if (baseUnits === null || baseUnits === undefined) {
    return "--";
  }

  let value: bigint;
  try {
    value = typeof baseUnits === "bigint" ? baseUnits : BigInt(baseUnits);
  } catch {
    return "--";
  }

  if (value < 0n) {
    return "--";
  }

  if (value === 0n) {
    const min = options.minimumFractionDigits ?? 2;
    return min > 0 ? `0.${"0".repeat(min)}` : "0";
  }

  const whole = value / USDC_BASE_UNIT;
  const remainder = value % USDC_BASE_UNIT;
  const minFrac = Math.min(options.minimumFractionDigits ?? 2, USDC_DECIMALS);
  const maxFrac = Math.min(options.maximumFractionDigits ?? USDC_DECIMALS, USDC_DECIMALS);

  const wholeFormatted = whole.toLocaleString("en-US");
  const fullFrac = remainder.toString().padStart(USDC_DECIMALS, "0").slice(0, maxFrac);
  const trimmedFrac = fullFrac.replace(/0+$/, "");
  const finalFrac =
    trimmedFrac.length < minFrac ? fullFrac.slice(0, minFrac) : trimmedFrac;

  return finalFrac.length > 0 ? `${wholeFormatted}.${finalFrac}` : wholeFormatted;
}

/**
 * Sums an iterable of base-unit amounts safely with BigInt.
 */
export function sumBaseUnits(amounts: Iterable<bigint>): bigint {
  let total = 0n;
  for (const amount of amounts) {
    total += amount;
  }
  return total;
}

/**
 * Shortens a Solana wallet address or signature for compact display while preserving copyable full precision.
 */
export function shortenAddress(address: string, chars = 4): string {
  if (!address || address.length <= chars * 2 + 3) {
    return address || "--";
  }
  return `${address.slice(0, chars)}...${address.slice(-chars)}`;
}
