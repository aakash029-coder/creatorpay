import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicCreatorPage } from "@/components/payment/public-creator-page";
import { getPublicEnv } from "@/lib/config/env";
import { getPublicCreatorByUsername } from "@/lib/db/creators";
import { normalizeHandle } from "@/lib/validation/schemas";

interface HandlePageProps {
  params: Promise<{ handle: string }>;
}

function extractAtHandle(rawParam: string): string | null {
  const decoded = decodeURIComponent(rawParam).trim();
  if (!decoded.startsWith("@")) {
    return null;
  }
  const normalized = normalizeHandle(decoded);
  return normalized.length >= 3 ? normalized : null;
}

export async function generateMetadata({ params }: HandlePageProps): Promise<Metadata> {
  const { handle } = await params;
  const cleanHandle = extractAtHandle(handle);
  if (!cleanHandle) {
    return { title: "Page Not Found" };
  }
  return {
    title: `Support @${cleanHandle} with USDC`,
    description: `Send direct USDC tips or manual monthly supporter payments to @${cleanHandle} on Solana via CreatorPay.`,
  };
}

export default async function CreatorHandlePublicPage({ params }: HandlePageProps) {
  const { handle } = await params;
  const cleanHandle = extractAtHandle(handle);

  if (!cleanHandle) {
    notFound();
  }

  const env = getPublicEnv();
  if (env.NEXT_PUBLIC_APP_MODE === "production") {
    const serverCreator = await getPublicCreatorByUsername(cleanHandle);
    return (
      <PublicCreatorPage
        requestedUsername={cleanHandle}
        mode="production"
        serverCreator={serverCreator}
      />
    );
  }

  return <PublicCreatorPage requestedUsername={cleanHandle} mode="demo" />;
}
