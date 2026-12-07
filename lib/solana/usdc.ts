import { address, isAddress, type InstructionPlan, type TransactionSigner } from "@solana/kit";
import {
  TOKEN_PROGRAM_ADDRESS,
  findAssociatedTokenPda,
  getTransferToATAInstructionPlanAsync,
} from "@solana-program/token";
import type { SolanaNetwork } from "@/lib/config/env";
import { getSolanaNetworkConfig, isOfficialUsdcMint } from "@/lib/solana/config";
import { USDC_DECIMALS } from "@/lib/money/usdc";

export interface UsdcPaymentBuildInput {
  payerSigner: TransactionSigner;
  supporterWallet: string;
  creatorWallet: string;
  amountBaseUnits: bigint;
  network: SolanaNetwork;
}

export function assertValidSolanaWallet(walletAddress: string, label = "Wallet"): void {
  if (!isAddress(walletAddress)) {
    throw new Error(`${label} address is not a valid Solana public key.`);
  }
}

export async function deriveUsdcAta(walletAddress: string, network: SolanaNetwork): Promise<string> {
  assertValidSolanaWallet(walletAddress, "Owner");
  const cfg = getSolanaNetworkConfig(network);
  const [ata] = await findAssociatedTokenPda({
    owner: address(walletAddress),
    tokenProgram: TOKEN_PROGRAM_ADDRESS,
    mint: address(cfg.usdcMint),
  });
  return ata;
}

/**
 * Builds an SPL Token TransferChecked instruction plan to the creator's verified USDC ATA,
 * creating the destination ATA idempotently if needed.
 */
export async function buildUsdcTransferPlan(
  input: UsdcPaymentBuildInput
): Promise<InstructionPlan> {
  const cfg = getSolanaNetworkConfig(input.network);
  if (!cfg.paymentsEnabled) {
    throw new Error(`${cfg.clusterLabel} payments are disabled until Mainnet readiness passes.`);
  }

  assertValidSolanaWallet(input.supporterWallet, "Supporter wallet");
  assertValidSolanaWallet(input.creatorWallet, "Creator wallet");

  if (!isOfficialUsdcMint(cfg.usdcMint, input.network)) {
    throw new Error("Configured USDC mint does not match official network mint.");
  }

  if (input.amountBaseUnits <= 0n) {
    throw new Error("Payment amount must be greater than 0 USDC.");
  }

  return getTransferToATAInstructionPlanAsync({
    payer: input.payerSigner,
    mint: address(cfg.usdcMint),
    authority: input.payerSigner,
    recipient: address(input.creatorWallet),
    amount: input.amountBaseUnits,
    decimals: USDC_DECIMALS,
  });
}

export type FriendlySolanaErrorCode =
  | "USER_REJECTED"
  | "INSUFFICIENT_USDC"
  | "INSUFFICIENT_SOL"
  | "MISSING_TOKEN_ACCOUNT"
  | "WRONG_NETWORK"
  | "RPC_TIMEOUT"
  | "WALLET_DISCONNECTED"
  | "UNKNOWN";

export function mapSolanaWalletError(err: unknown): {
  code: FriendlySolanaErrorCode;
  message: string;
} {
  const raw = err instanceof Error ? err.message : String(err ?? "");
  const lower = raw.toLowerCase();

  if (lower.includes("reject") || lower.includes("declined") || lower.includes("cancelled")) {
    return {
      code: "USER_REJECTED",
      message: "Transaction was cancelled in your wallet. Nothing was sent.",
    };
  }
  if (lower.includes("insufficient funds") || lower.includes("0x1")) {
    return {
      code: "INSUFFICIENT_USDC",
      message: "Insufficient USDC balance in your wallet for this amount.",
    };
  }
  if (lower.includes("attempt to debit an account") || lower.includes("lamports")) {
    return {
      code: "INSUFFICIENT_SOL",
      message: "Insufficient SOL in your wallet to cover Solana network transaction fees.",
    };
  }
  if (lower.includes("could not find account") || lower.includes("token account")) {
    return {
      code: "MISSING_TOKEN_ACCOUNT",
      message: "Your wallet does not have a USDC token account initialized on this network yet.",
    };
  }
  if (lower.includes("timeout") || lower.includes("429") || lower.includes("network")) {
    return {
      code: "RPC_TIMEOUT",
      message: "Solana RPC timed out. Please check your connection and try again.",
    };
  }
  if (lower.includes("disconnect")) {
    return {
      code: "WALLET_DISCONNECTED",
      message: "Your wallet disconnected mid-flow. Reconnect and try again.",
    };
  }

  return {
    code: "UNKNOWN",
    message: raw || "Wallet transaction could not be completed.",
  };
}
