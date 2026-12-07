import { getPublicEnv, type SolanaNetwork } from "@/lib/config/env";
import { OFFICIAL_USDC_MINTS, USDC_DECIMALS } from "@/lib/money/usdc";

export interface SolanaNetworkConfig {
  network: SolanaNetwork;
  clusterLabel: string;
  explorerClusterParam: string;
  usdcMint: string;
  usdcDecimals: typeof USDC_DECIMALS;
  rpcUrl: string;
  paymentsEnabled: boolean;
}

/**
 * Mainnet payments remain locked until Week 6 Mainnet Readiness Audit explicitly approves launch.
 */
export function isNetworkPaymentsEnabled(network: SolanaNetwork): boolean {
  if (network === "solana:devnet") return true;
  return process.env.NEXT_PUBLIC_ENABLE_MAINNET_PAYMENTS === "true";
}

export function getSolanaNetworkConfig(overrideNetwork?: SolanaNetwork): SolanaNetworkConfig {
  const env = getPublicEnv();
  const network = overrideNetwork ?? env.NEXT_PUBLIC_SOLANA_NETWORK;
  const isDevnet = network === "solana:devnet";

  return {
    network,
    clusterLabel: isDevnet ? "Solana Devnet" : "Solana Mainnet Beta",
    explorerClusterParam: isDevnet ? "?cluster=devnet" : "",
    usdcMint: OFFICIAL_USDC_MINTS[network],
    usdcDecimals: USDC_DECIMALS,
    rpcUrl: env.NEXT_PUBLIC_SOLANA_RPC_URL,
    paymentsEnabled: isNetworkPaymentsEnabled(network),
  };
}

export function getExplorerTxUrl(signature: string, network: SolanaNetwork): string {
  const suffix = network === "solana:devnet" ? "?cluster=devnet" : "";
  return `https://explorer.solana.com/tx/${encodeURIComponent(signature)}${suffix}`;
}

export function getExplorerAddressUrl(walletAddress: string, network: SolanaNetwork): string {
  const suffix = network === "solana:devnet" ? "?cluster=devnet" : "";
  return `https://explorer.solana.com/address/${encodeURIComponent(walletAddress)}${suffix}`;
}

/**
 * Strictly validates that a token mint matches the configured network's official USDC mint.
 * Rejects fake tokens even if they share the "USDC" name or symbol.
 */
export function isOfficialUsdcMint(mintAddress: string, network: SolanaNetwork): boolean {
  return mintAddress === OFFICIAL_USDC_MINTS[network];
}
