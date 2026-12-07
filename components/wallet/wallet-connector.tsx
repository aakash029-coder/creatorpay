"use client";

import * as React from "react";
import {
  useConnect,
  useConnectedWallet,
  useDisconnect,
  useIsWalletReady,
  useSignMessage,
  useWalletStatus,
  useWallets,
} from "@solana/kit-plugin-wallet/react";
import type { UiWallet } from "@wallet-standard/ui";
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  ExternalLink,
  ShieldCheck,
  Unplug,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { WalletStatusBadge, type WalletConnectionState } from "@/components/shared/wallet-status-badge";
import { useClient } from "@solana/react";
import type { BrowserSolanaClient } from "@/lib/solana/client";
import { getSolanaNetworkConfig } from "@/lib/solana/config";
import { shortenAddress } from "@/lib/money/usdc";

interface WalletConnectorProps {
  /** Show signed-nonce creator ownership verification button */
  showVerifyOwnership?: boolean;
  /** Mode override ('demo' uses clearly labeled demo preview fallback if desired) */
  mode?: "demo" | "production";
  onVerifiedWallet?: (walletAddress: string, walletId?: string) => void;
}

export function WalletConnector({
  showVerifyOwnership = false,
  mode = "production",
  onVerifiedWallet,
}: WalletConnectorProps) {
  const client = useClient<BrowserSolanaClient>();
  const mounted = React.useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const isReady = useIsWalletReady(client);
  const walletReady = mounted && isReady;
  const status = useWalletStatus(client);
  const connected = useConnectedWallet(client);
  const wallets = useWallets(client);
  const connectAction = useConnect(client);
  const disconnectAction = useDisconnect(client);
  const signMessageAction = useSignMessage(client);

  const networkCfg = React.useMemo(() => getSolanaNetworkConfig(), []);
  const [showFullAddress, setShowFullAddress] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [verifying, setVerifying] = React.useState(false);
  const [verifiedAddress, setVerifiedAddress] = React.useState<string | null>(null);

  const connectedAddress = connected?.account.address ?? null;
  const supportsConfiguredChain = connected
    ? connected.account.chains.includes(networkCfg.network)
    : true;

  let badgeState: WalletConnectionState = "disconnected";
  if (walletReady && (status === "connecting" || status === "reconnecting")) {
    badgeState = "connecting";
  } else if (walletReady && connectedAddress) {
    if (!supportsConfiguredChain) {
      badgeState = "unsupported_network";
    } else if (verifiedAddress === connectedAddress) {
      badgeState = "verified";
    } else {
      badgeState = "connected";
    }
  } else if (walletReady && error) {
    badgeState = "error";
  }

  async function handleConnect(wallet: UiWallet) {
    setError(null);
    try {
      await connectAction.dispatchAsync(wallet);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Wallet connection rejected.";
      setError(
        msg.toLowerCase().includes("reject")
          ? "Connection request was rejected in your wallet."
          : msg
      );
    }
  }

  async function handleDisconnect() {
    setError(null);
    try {
      await disconnectAction.dispatchAsync();
      setVerifiedAddress(null);
    } catch {
      setError("Could not disconnect cleanly.");
    }
  }

  async function handleCopy() {
    if (!connectedAddress) return;
    try {
      await navigator.clipboard.writeText(connectedAddress);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  async function handleVerifyOwnership() {
    if (!connectedAddress) return;
    setError(null);

    if (mode === "demo") {
      setError(
        "Demo Mode: Cryptographic nonce persistence to Supabase activates when NEXT_PUBLIC_APP_MODE=production."
      );
      return;
    }

    setVerifying(true);
    try {
      const nonceRes = await fetch("/api/wallets/nonce", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ walletAddress: connectedAddress }),
      });
      const nonceJson = (await nonceRes.json()) as {
        ok: boolean;
        data?: { nonce: string; messageToSign: string; expiresAt: string };
        error?: { message: string };
      };

      if (!nonceRes.ok || !nonceJson.ok || !nonceJson.data) {
        setError(nonceJson.error?.message ?? "Could not start wallet verification.");
        return;
      }

      const issuedMatch = nonceJson.data.messageToSign.match(/^Issued At: (.+)$/m);
      const issuedAtIso = issuedMatch?.[1] ?? new Date().toISOString();

      const sigBytes = await signMessageAction.dispatchAsync(
        new TextEncoder().encode(nonceJson.data.messageToSign)
      );
      const signatureBase64 = btoa(String.fromCharCode(...sigBytes));

      const verifyRes = await fetch("/api/wallets/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          walletAddress: connectedAddress,
          nonce: nonceJson.data.nonce,
          signatureBase64,
          issuedAtIso,
          expiresAtIso: nonceJson.data.expiresAt,
        }),
      });
      const verifyJson = (await verifyRes.json()) as {
        ok: boolean;
        data?: { wallet?: { id?: string } };
        error?: { message: string };
      };

      if (!verifyRes.ok || !verifyJson.ok) {
        setError(verifyJson.error?.message ?? "Wallet signature verification failed.");
        return;
      }

      setVerifiedAddress(connectedAddress);
      onVerifiedWallet?.(connectedAddress, verifyJson.data?.wallet?.id);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Wallet signing was cancelled.";
      setError(
        msg.toLowerCase().includes("reject")
          ? "Signature request was declined in your wallet."
          : msg
      );
    } finally {
      setVerifying(false);
    }
  }

  return (
    <div className="space-y-3 rounded-xl border border-border bg-secondary/30 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <WalletStatusBadge
          state={badgeState}
          address={connectedAddress}
          networkLabel={networkCfg.clusterLabel}
        />
        <span className="font-mono text-[11px] text-muted-foreground">{networkCfg.network}</span>
      </div>

      {!walletReady ? (
        <p className="text-xs text-muted-foreground">Detecting Wallet Standard wallets...</p>
      ) : connectedAddress ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs">
            <button
              type="button"
              onClick={() => setShowFullAddress((prev) => !prev)}
              className="truncate font-mono text-foreground hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              title="Click to toggle full address"
            >
              {showFullAddress ? connectedAddress : shortenAddress(connectedAddress, 6)}
            </button>
            <div className="flex items-center gap-1.5">
              <Button variant="ghost" size="sm" onClick={handleCopy}>
                <Copy aria-hidden="true" className="h-3.5 w-3.5" />
                <span>{copied ? "Copied" : "Copy"}</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleDisconnect}
                disabled={disconnectAction.isRunning}
              >
                <Unplug aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Disconnect</span>
              </Button>
            </div>
          </div>

          {!supportsConfiguredChain ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/60 dark:text-amber-200"
            >
              <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Your connected wallet is not set to <strong>{networkCfg.clusterLabel}</strong>.
                Switch networks in your wallet extension and reconnect.
              </span>
            </div>
          ) : null}

          {showVerifyOwnership ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button
                size="sm"
                onClick={handleVerifyOwnership}
                disabled={verifying || !supportsConfiguredChain}
              >
                <ShieldCheck aria-hidden="true" className="h-4 w-4" />
                <span>
                  {verifying
                    ? "Sign message in wallet..."
                    : verifiedAddress === connectedAddress
                      ? "Ownership Verified"
                      : "Verify & Link Wallet"}
                </span>
              </Button>
              {verifiedAddress === connectedAddress ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" />
                  Linked to account
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : wallets.length === 0 ? (
        <div className="space-y-2 text-xs text-muted-foreground">
          <p className="flex items-center gap-1.5 text-foreground">
            <Wallet aria-hidden="true" className="h-4 w-4 text-primary" />
            <span>No Solana Wallet Standard extension detected in this browser.</span>
          </p>
          <p>
            Install{" "}
            <a
              href="https://phantom.app"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 font-medium text-primary underline-offset-2 hover:underline"
            >
              Phantom <ExternalLink aria-hidden="true" className="h-3 w-3" />
            </a>{" "}
            or{" "}
            <a
              href="https://solflare.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 font-medium text-primary underline-offset-2 hover:underline"
            >
              Solflare <ExternalLink aria-hidden="true" className="h-3 w-3" />
            </a>{" "}
            and refresh this page.
          </p>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {wallets.map((w) => (
            <Button
              key={w.name}
              variant="outline"
              size="sm"
              onClick={() => handleConnect(w)}
              disabled={connectAction.isRunning}
            >
              <Wallet aria-hidden="true" className="h-3.5 w-3.5 text-primary" />
              <span>Connect {w.name}</span>
            </Button>
          ))}
        </div>
      )}

      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/60 dark:text-rose-300"
        >
          <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}
    </div>
  );
}
