import { NextResponse } from "next/server";
import { getPublicEnv } from "@/lib/config/env";

export async function GET() {
  const env = getPublicEnv();
  return NextResponse.json({
    ok: true,
    data: {
      status: "ok",
      mode: env.NEXT_PUBLIC_APP_MODE,
      network: env.NEXT_PUBLIC_SOLANA_NETWORK,
      timestamp: new Date().toISOString(),
    },
  });
}
