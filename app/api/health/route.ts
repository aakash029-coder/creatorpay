import { NextResponse } from "next/server";
import { getPublicEnv, getSafeSupabaseDiagnostics } from "@/lib/config/env";

export async function GET() {
  const env = getPublicEnv();
  const supabase = getSafeSupabaseDiagnostics();

  return NextResponse.json({
    ok: true,
    data: {
      status: "ok",
      mode: env.NEXT_PUBLIC_APP_MODE,
      network: env.NEXT_PUBLIC_SOLANA_NETWORK,
      supabase,
      timestamp: new Date().toISOString(),
    },
  });
}
