"use client";

import { AnimatedAccordion, type AccordionItemData } from "@/components/motion/primitives";

export const CREATORPAY_FAQS: AccordionItemData[] = [
  {
    q: "Does CreatorPay ever hold my money?",
    a: "No. Every payment moves directly from your supporter's Solana wallet to your verified Solana wallet using standard SPL Token TransferChecked. CreatorPay never custodies funds or asks for private keys.",
  },
  {
    q: "How much does CreatorPay cost?",
    a: "CreatorPay charges 0% platform fees to start. Supporters pay only standard Solana network fees (typically less than $0.01), and you receive 100% of the USDC amount.",
  },
  {
    q: "How do monthly supporter memberships work?",
    a: "Supporters explicitly approve their initial membership payment and manually approve each monthly renewal in their wallet. There are zero automatic recurring charges or hidden authorizations.",
  },
  {
    q: "How does CreatorPay verify payments?",
    a: "After a supporter signs a transaction, CreatorPay fetches it directly from Solana RPC on the server and checks finality, the official USDC mint address, creator wallet destination, and exact base-unit amount before confirming.",
  },
  {
    q: "Which Solana wallets are supported?",
    a: "Any Wallet Standard-compatible Solana wallet—including Phantom, Solflare, and Backpack—can be used to verify your creator address or send USDC support.",
  },
];

export function FaqAccordion({ defaultOpenIndex = 0 }: { defaultOpenIndex?: number | null }) {
  return <AnimatedAccordion items={CREATORPAY_FAQS} defaultOpenIndex={defaultOpenIndex} />;
}
