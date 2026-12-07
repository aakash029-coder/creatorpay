import { describe, expect, it } from "vitest";
import { createInitialDemoState } from "@/lib/demo/sample-data";
import {
  membershipTierSchema,
  profileUpdateSchema,
  tipConfigSchema,
} from "@/lib/validation/schemas";
import { sumBaseUnits } from "@/lib/money/usdc";

describe("Week 2 domain validation & demo accounting", () => {
  it("sums only confirmed demo payments without floats", () => {
    const state = createInitialDemoState();
    const confirmed = state.payments.filter((p) => p.status === "confirmed");
    expect(sumBaseUnits(confirmed.map((p) => p.amountBaseUnits))).toBe(63_000_000n);
  });

  it("rejects invalid tip ranges and out-of-range presets", () => {
    const badRange = tipConfigSchema.safeParse({
      tipsEnabled: true,
      minAmountBaseUnits: 10_000_000n,
      maxAmountBaseUnits: 5_000_000n,
      defaultAmountBaseUnits: 10_000_000n,
      supportMessage: "Thanks!",
      showRecentTransactions: true,
      presets: [{ id: "1", label: "Tip", amountBaseUnits: 10_000_000n }],
    });
    expect(badRange.success).toBe(false);

    const badPreset = tipConfigSchema.safeParse({
      tipsEnabled: true,
      minAmountBaseUnits: 5_000_000n,
      maxAmountBaseUnits: 100_000_000n,
      defaultAmountBaseUnits: 10_000_000n,
      supportMessage: "Thanks!",
      showRecentTransactions: true,
      presets: [{ id: "1", label: "Too small", amountBaseUnits: 1_000_000n }],
    });
    expect(badPreset.success).toBe(false);
  });

  it("validates profile social URLs and blocks javascript: schemes", () => {
    const state = createInitialDemoState();
    const bad = profileUpdateSchema.safeParse({
      ...state.profile,
      websiteUrl: "javascript:alert(1)",
    });
    expect(bad.success).toBe(false);

    const good = profileUpdateSchema.safeParse(state.profile);
    expect(good.success).toBe(true);
  });

  it("requires positive amount and at least one benefit on membership tiers", () => {
    expect(
      membershipTierSchema.safeParse({
        name: "Club",
        description: "Monthly sketches",
        monthlyAmountBaseUnits: 0n,
        benefits: ["Archive"],
        imageUrl: "",
        isActive: true,
      }).success
    ).toBe(false);

    expect(
      membershipTierSchema.safeParse({
        name: "Club",
        description: "Monthly sketches",
        monthlyAmountBaseUnits: 8_000_000n,
        benefits: ["Archive"],
        imageUrl: "",
        isActive: true,
      }).success
    ).toBe(true);
  });
});
