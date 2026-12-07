import { isSignature } from "@solana/kit";
import type { SolanaNetwork } from "@/lib/config/env";
import { OFFICIAL_USDC_MINTS, USDC_DECIMALS } from "@/lib/money/usdc";
import { deriveUsdcAta } from "@/lib/solana/usdc";

export interface ExpectedPaymentIntent {
  id: string;
  creatorWalletAddress: string;
  amountBaseUnits: bigint;
  network: SolanaNetwork;
  tokenMintAddress: string;
}

export interface RpcTokenBalanceEntry {
  accountIndex: number;
  mint: string;
  owner?: string;
  uiTokenAmount: {
    amount: string;
    decimals: number;
  };
}

export interface RpcParsedInstruction {
  program?: string;
  programId?: string;
  parsed?: {
    type?: string;
    info?: {
      mint?: string;
      source?: string;
      destination?: string;
      authority?: string;
      amount?: string;
      tokenAmount?: {
        amount: string;
        decimals: number;
      };
    };
  };
}

export interface RpcTransactionSnapshot {
  meta: {
    err: unknown;
    preTokenBalances?: RpcTokenBalanceEntry[] | null;
    postTokenBalances?: RpcTokenBalanceEntry[] | null;
  } | null;
  transaction: {
    message: {
      accountKeys: Array<string | { pubkey: string; signer?: boolean }>;
      instructions: RpcParsedInstruction[];
    };
  };
}

export type VerificationOutcome =
  | {
      verified: true;
      supporterWallet: string;
      destinationAta: string;
      transferredBaseUnits: string;
    }
  | {
      verified: false;
      outcomeStatus: "pending" | "failed" | "rejected";
      code: string;
      reason: string;
    };

function extractAccountKey(entry: string | { pubkey: string }): string {
  return typeof entry === "string" ? entry : entry.pubkey;
}

/**
 * Pure, deterministic independent verifier for Solana USDC TransferChecked transactions.
 * Checks execution success, official USDC mint, 6 decimals, destination ATA/owner, and exact amount.
 */
export async function verifyUsdcTransactionSnapshot(
  intent: ExpectedPaymentIntent,
  txSignature: string,
  tx: RpcTransactionSnapshot | null
): Promise<VerificationOutcome> {
  if (!isSignature(txSignature)) {
    return {
      verified: false,
      outcomeStatus: "rejected",
      code: "INVALID_SIGNATURE",
      reason: "Transaction signature is not a valid base58 Solana signature.",
    };
  }

  const officialMint = OFFICIAL_USDC_MINTS[intent.network];
  if (intent.tokenMintAddress !== officialMint) {
    return {
      verified: false,
      outcomeStatus: "rejected",
      code: "INTENT_MINT_MISMATCH",
      reason: "Payment intent does not match the configured network's official USDC mint.",
    };
  }

  if (!tx) {
    return {
      verified: false,
      outcomeStatus: "pending",
      code: "TX_NOT_CONFIRMED_YET",
      reason: "Transaction is not confirmed on Solana RPC yet.",
    };
  }

  if (!tx.meta || tx.meta.err !== null) {
    return {
      verified: false,
      outcomeStatus: "failed",
      code: "TX_FAILED_ON_CHAIN",
      reason: "On-chain transaction execution failed.",
    };
  }

  const expectedDestinationAta = await deriveUsdcAta(
    intent.creatorWalletAddress,
    intent.network
  );

  // 1. Verify TransferChecked / SPL token instruction targeting official USDC mint + creator ATA
  const instructions = tx.transaction?.message?.instructions ?? [];
  const matchingInstruction = instructions.find((ix) => {
    const type = ix.parsed?.type;
    const info = ix.parsed?.info;
    if (!info || (type !== "transferChecked" && type !== "transfer")) {
      return false;
    }
    if (info.destination !== expectedDestinationAta) {
      return false;
    }
    if (type === "transferChecked") {
      if (info.mint !== officialMint) return false;
      if (info.tokenAmount?.decimals !== USDC_DECIMALS) return false;
      if (info.tokenAmount?.amount !== intent.amountBaseUnits.toString()) return false;
    } else if (info.amount !== intent.amountBaseUnits.toString()) {
      return false;
    }
    return true;
  });

  if (!matchingInstruction) {
    // Determine the most accurate rejection reason for audit logging
    const anyTransfer = instructions.find(
      (ix) => ix.parsed?.type === "transferChecked" || ix.parsed?.type === "transfer"
    );
    if (anyTransfer?.parsed?.info?.mint && anyTransfer.parsed.info.mint !== officialMint) {
      return {
        verified: false,
        outcomeStatus: "rejected",
        code: "FAKE_OR_WRONG_MINT",
        reason: "Transaction transferred a non-USDC token mint.",
      };
    }
    if (
      anyTransfer?.parsed?.info?.destination &&
      anyTransfer.parsed.info.destination !== expectedDestinationAta
    ) {
      return {
        verified: false,
        outcomeStatus: "rejected",
        code: "WRONG_RECIPIENT",
        reason: "Transaction destination token account does not belong to the creator wallet.",
      };
    }
    return {
      verified: false,
      outcomeStatus: "rejected",
      code: "MISSING_OR_MISMATCHED_TRANSFER",
      reason: "No valid USDC transfer matching the expected recipient and amount was found.",
    };
  }

  // 2. Independently confirm post-minus-pre token balance delta for creator's ATA + official mint
  const accountKeys = (tx.transaction?.message?.accountKeys ?? []).map(extractAccountKey);
  const destAccountIndex = accountKeys.findIndex((key) => key === expectedDestinationAta);

  const postEntry = (tx.meta.postTokenBalances ?? []).find(
    (b) =>
      b.mint === officialMint &&
      (b.owner === intent.creatorWalletAddress ||
        (destAccountIndex >= 0 && b.accountIndex === destAccountIndex))
  );

  if (!postEntry) {
    return {
      verified: false,
      outcomeStatus: "rejected",
      code: "DESTINATION_BALANCE_NOT_CREDITED",
      reason: "Creator's official USDC token account did not receive a balance update.",
    };
  }

  if (postEntry.uiTokenAmount.decimals !== USDC_DECIMALS) {
    return {
      verified: false,
      outcomeStatus: "rejected",
      code: "INVALID_TOKEN_DECIMALS",
      reason: "Token decimals do not match USDC (6 decimals).",
    };
  }

  const preEntry = (tx.meta.preTokenBalances ?? []).find(
    (b) => b.accountIndex === postEntry.accountIndex && b.mint === officialMint
  );

  const postAmount = BigInt(postEntry.uiTokenAmount.amount);
  const preAmount = preEntry ? BigInt(preEntry.uiTokenAmount.amount) : 0n;
  const delta = postAmount - preAmount;

  if (delta !== intent.amountBaseUnits) {
    return {
      verified: false,
      outcomeStatus: "rejected",
      code: "AMOUNT_MISMATCH",
      reason: `Credited USDC amount (${delta.toString()}) does not match expected intent (${intent.amountBaseUnits.toString()}).`,
    };
  }

  const supporterWallet =
    matchingInstruction.parsed?.info?.authority ?? accountKeys[0] ?? "unknown";

  return {
    verified: true,
    supporterWallet,
    destinationAta: expectedDestinationAta,
    transferredBaseUnits: delta.toString(),
  };
}
