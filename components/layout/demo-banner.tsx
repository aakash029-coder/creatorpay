import { FlaskConical } from "lucide-react";

export function DemoBanner({ mode }: { mode: "demo" | "production" }) {
  if (mode !== "demo") return null;

  return (
    <div
      role="status"
      className="border-b border-amber-200/80 bg-amber-50/90 px-4 py-2 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/60 dark:text-amber-200"
    >
      <div className="mx-auto flex max-w-6xl items-center justify-center gap-2 text-center">
        <FlaskConical aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
        <span>
          <strong>Demo Mode:</strong> Sample creator previews and simulated UI flows are labeled.
          Live Solana Devnet USDC payments and verification arrive in Weeks 3–4.
        </span>
      </div>
    </div>
  );
}
