import type { Metadata } from "next";
import Link from "next/link";
import { FaqAccordion } from "@/components/sections/faq-accordion";

export const metadata: Metadata = {
  title: "FAQ",
  description: "Frequently asked questions about CreatorPay, USDC, wallets, and security.",
};

export default function FaqPage() {
  return (
    <div className="mx-auto w-full max-w-4xl px-[clamp(1rem,3vw,1.5rem)] py-[clamp(2.75rem,5vw,4rem)]">
      <div className="space-y-2.5">
        <p className="text-sm font-medium text-primary">FAQ</p>
        <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          Frequently asked questions
        </h1>
        <p className="text-base leading-relaxed text-muted-foreground">
          Clear answers on how CreatorPay handles custody, USDC verification, and memberships.
        </p>
      </div>

      <div className="mt-10">
        <FaqAccordion defaultOpenIndex={0} />
      </div>

      <div className="mt-10 text-sm text-muted-foreground">
        Still have questions?{" "}
        <Link href="/how-it-works" className="font-medium text-primary underline-offset-4 hover:underline">
          See how CreatorPay works
        </Link>
        .
      </div>
    </div>
  );
}
