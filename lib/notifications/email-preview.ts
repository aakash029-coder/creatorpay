import { formatUsdcFromBaseUnits, shortenAddress } from "@/lib/money/usdc";

export interface EmailNotificationPreview {
  subject: string;
  recipientLabel: string;
  bodyText: string;
  deliveryMode: "local_preview" | "provider_adapter";
}

/**
 * Builds an email notification preview without requiring paid external email services locally.
 * Production deployments can plug a transactional provider (e.g. Resend/Postmark) into this adapter.
 */
export function buildPaymentEmailPreview(params: {
  creatorDisplayName: string;
  creatorUsername: string;
  amountBaseUnits: bigint;
  paymentType: "tip" | "membership";
  supporterWallet: string;
  explorerUrl: string;
}): EmailNotificationPreview {
  const formattedUsdc = formatUsdcFromBaseUnits(params.amountBaseUnits);
  const typeLabel = params.paymentType === "membership" ? "manual membership" : "tip";

  return {
    subject: `CreatorPay: Verified $${formattedUsdc} USDC ${typeLabel} received`,
    recipientLabel: `@${params.creatorUsername} (Creator email kept private)`,
    bodyText: [
      `Hi ${params.creatorDisplayName},`,
      "",
      `You received a verified $${formattedUsdc} USDC ${typeLabel} directly into your Solana wallet.`,
      `Supporter wallet: ${shortenAddress(params.supporterWallet, 6)}`,
      `On-chain proof: ${params.explorerUrl}`,
      "",
      "— CreatorPay (Non-Custodial Notification Preview)",
    ].join("\n"),
    deliveryMode: "local_preview",
  };
}
