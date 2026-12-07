import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = {
  title: "FAQ",
  description: "Frequently asked questions about CreatorPay, USDC, wallets, and security.",
};

const FAQ_ITEMS = [
  {
    q: "What is CreatorPay?",
    a: "CreatorPay is an open-source creator monetization platform where you publish a single payment page (/creator/your-name) to receive direct USDC tips and manual monthly memberships on Solana.",
  },
  {
    q: "Do I need to give CreatorPay my seed phrase or private keys?",
    a: "Never. CreatorPay only asks you to connect a Wallet Standard wallet (such as Phantom or Solflare) and sign a harmless verification message proving ownership of your public address.",
  },
  {
    q: "How do monthly supporter memberships work without auto-billing?",
    a: "In the MVP, supporters explicitly approve their initial membership payment and manually approve each monthly renewal in their wallet. CreatorPay tracks renewal dates transparently without hidden recurring debits.",
  },
  {
    q: "Which tokens are accepted?",
    a: "Genuine USDC on Solana only (official Devnet mint during testing and official Mainnet USDC mint once Mainnet readiness passes). Any token pretending to be USDC with a different mint address is rejected.",
  },
  {
    q: "Why am I seeing a Demo Mode banner right now?",
    a: "We are building CreatorPay transparently in six weekly milestones. Week 1 delivers the architecture, database schema, design system, and public website in safe local Demo Mode before connecting Supabase (Week 3) and Solana Devnet (Week 4).",
  },
];

export default function FaqPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
      <div className="space-y-3">
        <Badge variant="default">FAQ</Badge>
        <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Frequently asked questions
        </h1>
        <p className="text-base text-muted-foreground">
          Clear answers on how CreatorPay handles custody, USDC verification, and memberships.
        </p>
      </div>

      <div className="mt-10 space-y-4">
        {FAQ_ITEMS.map((item) => (
          <Card key={item.q}>
            <CardHeader>
              <CardTitle className="text-lg">{item.q}</CardTitle>
              <CardDescription className="pt-1 text-sm leading-relaxed">
                {item.a}
              </CardDescription>
            </CardHeader>
          </Card>
        ))}
      </div>

      <div className="mt-10 text-sm text-muted-foreground">
        Still have questions?{" "}
        <Link href="/how-it-works" className="font-medium text-primary underline-offset-4 hover:underline">
          Walk through how CreatorPay works
        </Link>
        .
      </div>
    </div>
  );
}
