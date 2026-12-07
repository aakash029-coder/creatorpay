import type { Metadata } from "next";
import { PublicCreatorPage } from "@/components/payment/public-creator-page";
import { getPublicEnv } from "@/lib/config/env";
import { getPublicCreatorByUsername } from "@/lib/db/creators";

interface PageProps {
  params: Promise<{ username: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { username } = await params;
  return {
    title: `Support @${username} with USDC`,
    description: `Send direct USDC tips or manual monthly supporter payments to @${username} on Solana via CreatorPay.`,
  };
}

export default async function CreatorPublicPage({ params }: PageProps) {
  const { username } = await params;
  const env = getPublicEnv();

  if (env.NEXT_PUBLIC_APP_MODE === "production") {
    const serverCreator = await getPublicCreatorByUsername(username);
    return (
      <PublicCreatorPage
        requestedUsername={username}
        mode="production"
        serverCreator={serverCreator}
      />
    );
  }

  return <PublicCreatorPage requestedUsername={username} mode="demo" />;
}
