import Link from "next/link";
import { ArrowLeft, ExternalLink, FlaskConical, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PaymentStatusBadge, type PaymentStatus } from "@/components/shared/payment-status-badge";
import { UsdcAmount } from "@/components/shared/usdc-amount";
import { EmptyState } from "@/components/shared/empty-state";
import { getPublicEnv } from "@/lib/config/env";
import { createInitialDemoState } from "@/lib/demo/sample-data";
import { getExplorerTxUrl } from "@/lib/solana/config";
import { shortenAddress } from "@/lib/money/usdc";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { z } from "zod";

interface ReceiptPageProps {
  params: Promise<{ id: string }>;
}

export default async function PaymentReceiptPage({ params }: ReceiptPageProps) {
  const { id } = await params;
  const env = getPublicEnv();
  const isDemo = env.NEXT_PUBLIC_APP_MODE === "demo";

  let receipt: {
    id: string;
    status: PaymentStatus;
    amountBaseUnits: bigint;
    paymentType: "tip" | "membership";
    network: "solana:devnet" | "solana:mainnet";
    signature: string | null;
    creatorUsername: string | null;
    creatorDisplayName: string | null;
    confirmedAt: string | null;
  } | null = null;

  if (isDemo) {
    const demo = createInitialDemoState();
    const match = demo.payments.find((p) => p.id === id);
    if (match) {
      receipt = {
        id: match.id,
        status: match.status,
        amountBaseUnits: match.amountBaseUnits,
        paymentType: match.paymentType,
        network: env.NEXT_PUBLIC_SOLANA_NETWORK,
        signature: match.signature,
        creatorUsername: demo.profile.username,
        creatorDisplayName: demo.profile.displayName,
        confirmedAt: match.createdAt,
      };
    }
  } else if (z.string().uuid().safeParse(id).success) {
    const admin = createSupabaseAdminClient();
    const { data } = await admin
      .from("payments")
      .select(
        "id, status, amount_base_units, payment_type, network, transaction_signature, confirmed_at, creator_profiles(username, display_name)"
      )
      .eq("id", id)
      .maybeSingle();

    if (data) {
      const creatorInfo = Array.isArray(data.creator_profiles)
        ? data.creator_profiles[0]
        : data.creator_profiles;
      receipt = {
        id: data.id as string,
        status: data.status as PaymentStatus,
        amountBaseUnits: BigInt(data.amount_base_units),
        paymentType: data.payment_type as "tip" | "membership",
        network: data.network,
        signature: (data.transaction_signature as string | null) ?? null,
        creatorUsername: creatorInfo?.username ?? null,
        creatorDisplayName: creatorInfo?.display_name ?? null,
        confirmedAt: (data.confirmed_at as string | null) ?? null,
      };
    }
  }

  if (!receipt) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 sm:px-6">
        <EmptyState
          title="Receipt not found"
          description="We could not locate a payment receipt matching that identifier."
          action={
            <Link
              href="/"
              className="inline-flex h-10 min-h-10 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground"
            >
              Return home
            </Link>
          }
        />
      </div>
    );
  }

  const explorerUrl = receipt.signature
    ? getExplorerTxUrl(receipt.signature, receipt.network)
    : null;

  return (
    <div className="mx-auto max-w-xl px-4 py-12 sm:px-6">
      <Card>
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <PaymentStatusBadge status={receipt.status} />
            {isDemo ? (
              <Badge variant="warning">
                <FlaskConical aria-hidden="true" className="h-3.5 w-3.5" />
                Demo Sample Receipt
              </Badge>
            ) : (
              <Badge variant="success">
                <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" />
                Server Verified
              </Badge>
            )}
          </div>
          <CardTitle className="text-2xl">
            <UsdcAmount baseUnits={receipt.amountBaseUnits} />
          </CardTitle>
          <CardDescription>
            {receipt.paymentType === "membership"
              ? "Manual Monthly Supporter Membership"
              : "Direct USDC Tip"}{" "}
            {receipt.creatorDisplayName ? `to ${receipt.creatorDisplayName}` : ""}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4 text-xs">
          <div className="space-y-2 rounded-lg border border-border bg-secondary/40 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Network</span>
              <span className="font-mono font-medium text-foreground">{receipt.network}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Transaction signature</span>
              <span className="font-mono text-foreground">
                {receipt.signature ? shortenAddress(receipt.signature, 8) : "Pending"}
              </span>
            </div>
            {receipt.confirmedAt ? (
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Timestamp (UTC)</span>
                <span className="font-mono text-foreground">{receipt.confirmedAt}</span>
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-2.5">
            {explorerUrl ? (
              <a
                href={explorerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 min-h-10 items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
              >
                <span>View on Solana Explorer</span>
                <ExternalLink aria-hidden="true" className="h-4 w-4" />
              </a>
            ) : null}

            {receipt.creatorUsername ? (
              <Link
                href={`/creator/${receipt.creatorUsername}`}
                className="inline-flex h-10 min-h-10 items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-secondary"
              >
                <ArrowLeft aria-hidden="true" className="h-4 w-4" />
                <span>Back to @{receipt.creatorUsername}</span>
              </Link>
            ) : null}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
