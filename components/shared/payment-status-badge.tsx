import { AlertCircle, CheckCircle2, Clock, Loader2, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export type PaymentStatus = "pending" | "submitted" | "confirmed" | "failed" | "rejected";

const STATUS_META: Record<
  PaymentStatus,
  {
    label: string;
    variant: "secondary" | "warning" | "success" | "destructive";
    icon: typeof Clock;
  }
> = {
  pending: { label: "Awaiting approval", variant: "secondary", icon: Clock },
  submitted: { label: "Verifying on Solana", variant: "warning", icon: Loader2 },
  confirmed: { label: "Confirmed USDC", variant: "success", icon: CheckCircle2 },
  failed: { label: "Failed", variant: "destructive", icon: AlertCircle },
  rejected: { label: "Rejected", variant: "destructive", icon: ShieldAlert },
};

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const meta = STATUS_META[status];
  const Icon = meta.icon;

  return (
    <Badge variant={meta.variant}>
      <Icon
        aria-hidden="true"
        className={status === "submitted" ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"}
      />
      <span>{meta.label}</span>
    </Badge>
  );
}
