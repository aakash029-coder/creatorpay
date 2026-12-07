import { describe, expect, it } from "vitest";
import {
  OFFICIAL_USDC_MINTS,
  USDC_BASE_UNIT,
  formatUsdcFromBaseUnits,
  parseUsdcToBaseUnits,
  shortenAddress,
  sumBaseUnits,
} from "@/lib/money/usdc";

describe("USDC base-unit arithmetic and formatting", () => {
  it("parses exact decimal strings into integer base units", () => {
    expect(parseUsdcToBaseUnits("1")).toBe(1_000_000n);
    expect(parseUsdcToBaseUnits("5.25")).toBe(5_250_000n);
    expect(parseUsdcToBaseUnits("0.000001")).toBe(1n);
    expect(USDC_BASE_UNIT).toBe(1_000_000n);
  });

  it("rejects negative numbers, scientific notation, and excess decimals", () => {
    expect(() => parseUsdcToBaseUnits("-5")).toThrow();
    expect(() => parseUsdcToBaseUnits("1e5")).toThrow();
    expect(() => parseUsdcToBaseUnits("1.1234567")).toThrow();
    expect(() => parseUsdcToBaseUnits("abc")).toThrow();
  });

  it("formats base units cleanly without floats or NaN", () => {
    expect(formatUsdcFromBaseUnits(0n)).toBe("0.00");
    expect(formatUsdcFromBaseUnits(5_000_000n)).toBe("5.00");
    expect(formatUsdcFromBaseUnits(1_250_500_000n)).toBe("1,250.50");
    expect(formatUsdcFromBaseUnits(123_456n, { minimumFractionDigits: 2 })).toBe("0.123456");
    expect(formatUsdcFromBaseUnits(null)).toBe("--");
    expect(formatUsdcFromBaseUnits(undefined)).toBe("--");
    expect(formatUsdcFromBaseUnits(-1n)).toBe("--");
  });

  it("sums BigInt values without precision drift", () => {
    expect(sumBaseUnits([100_000n, 200_000n, 700_000n])).toBe(1_000_000n);
  });

  it("uses official Solana USDC mints", () => {
    expect(OFFICIAL_USDC_MINTS["solana:devnet"]).toBe(
      "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU"
    );
    expect(OFFICIAL_USDC_MINTS["solana:mainnet"]).toBe(
      "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"
    );
  });

  it("shortens Solana addresses safely", () => {
    expect(shortenAddress("7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU")).toBe("7xKX...gAsU");
    expect(shortenAddress("")).toBe("--");
  });
});
