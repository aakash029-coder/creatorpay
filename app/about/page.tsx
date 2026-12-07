import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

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
    <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
      <div className="space-y-3">
        <Badge variant="default">About CreatorPay</Badge>
        <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Payment infrastructure built for independent creators
        </h1>
        <p className="text-base leading-relaxed text-muted-foreground">
          CreatorPay started with a simple observation: independent educators, open-source
          developers, artists, and freelancers should not need to build custom websites or lose a
          heavy cut to cross-border payment fees just to accept global support.
        </p>
      </div>

      <Card className="mt-10">
        <CardHeader>
          <div className="flex items-center gap-2 text-primary">
            <ShieldCheck aria-hidden="true" className="h-5 w-5" />
            <CardTitle>Our 6 Core Engineering Principles</CardTitle>
          </div>
          <CardDescription>
            Every line of code in CreatorPay is audited against these rules.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="space-y-3 text-sm text-foreground">
            {PRINCIPLES.map((item, idx) => (
              <li
                key={item}
                className="flex items-start gap-3 rounded-lg border border-border bg-background p-3.5"
              >
                <span className="font-mono text-xs font-semibold text-primary">0{idx + 1}</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
