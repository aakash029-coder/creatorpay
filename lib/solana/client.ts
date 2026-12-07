import { createClient, createSolanaRpc } from "@solana/kit";
import { solanaRpc } from "@solana/kit-plugin-rpc";
import { walletSigner } from "@solana/kit-plugin-wallet";
import { getSolanaNetworkConfig } from "@/lib/solana/config";

export function createBrowserSolanaClient() {
  const cfg = getSolanaNetworkConfig();
  return createClient()
    .use(
      walletSigner({
        chain: cfg.network,
        autoConnect: true,
      })
    )
    .use(
      solanaRpc({
        rpcUrl: cfg.rpcUrl,
      })
    );
}

export type BrowserSolanaClient = ReturnType<typeof createBrowserSolanaClient>;

let cachedBrowserClient: BrowserSolanaClient | null = null;

export function getBrowserSolanaClient(): BrowserSolanaClient {
  if (!cachedBrowserClient) {
    cachedBrowserClient = createBrowserSolanaClient();
  }
  return cachedBrowserClient;
}

export function createServerSolanaRpc(rpcUrl: string) {
  return createSolanaRpc(rpcUrl);
}
