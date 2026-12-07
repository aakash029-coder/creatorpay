import type { Metadata } from "next";
import { PricingSpotlight } from "@/components/sections/pricing-spotlight";

export const metadata: Metadata = {
  title: "Pricing",
  description: "CreatorPay pricing: free to start with 0% CreatorPay platform fee.",
};

export default function PricingPage() {
  return (
    <div className="mx-auto w-full max-w-5xl px-[clamp(1rem,3vw,1.5rem)] py-[clamp(2.75rem,5vw,4rem)]">
      <div className="max-w-2xl space-y-2.5">
        <p className="text-sm font-medium text-primary">Pricing</p>
        <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          Simple, transparent pricing
        </h1>
        <p className="text-base leading-relaxed text-muted-foreground">
          CreatorPay is free to start and takes 0% of your USDC payments. You keep the full amount
          your supporters send.
        </p>
      </div>

      <div className="mt-10">
        <PricingSpotlight />
      </div>
    </div>
  );
}
