"use client";

import * as React from "react";
import { ClientProvider } from "@solana/react";
import { getBrowserSolanaClient } from "@/lib/solana/client";

export function SolanaProvider({ children }: { children: React.ReactNode }) {
  const client = React.useMemo(() => getBrowserSolanaClient(), []);
  return <ClientProvider client={client}>{children}</ClientProvider>;
}
