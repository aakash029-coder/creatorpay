import { AlertTriangle, CheckCircle2, Loader2, ShieldCheck, Unplug, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { shortenAddress } from "@/lib/money/usdc";

export type WalletConnectionState =
  | "disconnected"
  | "connecting"
  | "connected"
  | "verified"
  | "unsupported_network"
  | "error";

interface WalletStatusBadgeProps {
  state: WalletConnectionState;
  address?: string | null;
  networkLabel?: string;
}

export function WalletStatusBadge({ state, address, networkLabel }: WalletStatusBadgeProps) {
  switch (state) {
    case "verified":
      return (
        <Badge variant="success">
          <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" />
          <span className="font-mono tabular-nums">
            {address ? shortenAddress(address) : "Verified"}
          </span>
          {networkLabel ? <span className="opacity-80">({networkLabel})</span> : null}
        </Badge>
      );
    case "connected":
      return (
        <Badge variant="default">
          <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" />
          <span className="font-mono tabular-nums">
            {address ? shortenAddress(address) : "Connected"}
          </span>
        </Badge>
      );
    case "connecting":
      return (
        <Badge variant="warning">
          <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
          <span>Connecting wallet</span>
        </Badge>
      );
    case "unsupported_network":
      return (
        <Badge variant="warning">
          <AlertTriangle aria-hidden="true" className="h-3.5 w-3.5" />
          <span>Wrong network</span>
        </Badge>
      );
    case "error":
      return (
        <Badge variant="destructive">
          <Unplug aria-hidden="true" className="h-3.5 w-3.5" />
          <span>Wallet error</span>
        </Badge>
      );
    default:
      return (
        <Badge variant="secondary">
          <Wallet aria-hidden="true" className="h-3.5 w-3.5" />
          <span>Not connected</span>
        </Badge>
      );
  }
}
