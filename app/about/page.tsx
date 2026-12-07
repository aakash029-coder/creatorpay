import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "About",
  description:
    "CreatorPay's mission, non-custodial architecture principles, and open-source commitment.",
};

const PRINCIPLES = [
  "Creators receive payments directly into their own Solana wallets.",
  "CreatorPay never holds user funds, private keys, or seed phrases.",
  "Supporters explicitly approve every tip and manual membership renewal.",
  "Payments are verified independently on Solana before appearing as confirmed.",
  "Official USDC mint addresses are enforced strictly; look-alike tokens are rejected.",
  "Zero speculative CreatorPay token and zero unnecessary smart contracts.",
];

export default function AboutPage() {
  return (
    <div className="mx-auto w-full max-w-4xl px-[clamp(1rem,3vw,1.5rem)] py-[clamp(2.75rem,5vw,4rem)]">
      <div className="space-y-2.5">
        <p className="text-sm font-medium text-primary">About CreatorPay</p>
        <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          Payment infrastructure built for independent creators
        </h1>
        <p className="text-base leading-relaxed text-muted-foreground">
          CreatorPay started with a simple goal: independent educators, open-source developers,
          artists, and freelancers should not have to build custom websites or lose small tips to
          high cross-border fees just to accept global support.
        </p>
      </div>

      <Card className="mt-10">
        <CardHeader>
          <div className="flex items-center gap-2 text-primary">
            <ShieldCheck aria-hidden="true" className="h-5 w-5" />
            <CardTitle>Our 6 Core Principles</CardTitle>
          </div>
          <CardDescription>
            Every product decision in CreatorPay follows these non-custodial rules.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="space-y-3 text-sm text-foreground">
            {PRINCIPLES.map((item, idx) => (
              <li
                key={item}
                className="flex items-start gap-3 rounded-lg border border-border bg-background p-3.5"
              >
                <span className="text-xs font-medium tabular-nums text-primary">{idx + 1}.</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
