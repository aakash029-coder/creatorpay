import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getPublicCreatorByUsername } from "@/lib/db/creators";
import { shortenAddress } from "@/lib/money/usdc";

interface EmbedPageProps {
  params: Promise<{ username: string }>;
}

export async function generateMetadata({ params }: EmbedPageProps): Promise<Metadata> {
  const { username } = await params;
  return {
    title: `Support @${username}`,
    robots: { index: false, follow: false },
  };
}

export default async function CreatorEmbedPage({ params }: EmbedPageProps) {
  const { username } = await params;
  const creator = await getPublicCreatorByUsername(username);

  if (!creator) {
    return (
      <div className="flex min-h-[220px] items-center justify-center p-4">
        <Card className="w-full max-w-sm">
          <CardHeader>
            <CardTitle as="h1" className="text-base">
              Creator page unavailable
            </CardTitle>
            <CardDescription>
              This creator handle is invalid or hidden from public view.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-[240px] items-center justify-center p-4">
      <Card className="w-full max-w-sm border-primary/25">
        <CardHeader className="space-y-2 pb-3">
          <div className="flex items-center justify-between gap-2">
            <Badge variant="success">
              <ShieldCheck aria-hidden="true" className="h-3 w-3" />
              Verified CreatorPay
            </Badge>
            <span className="text-[11px] font-medium text-muted-foreground">USDC on Solana</span>
          </div>
          <CardTitle className="text-lg">{creator.displayName}</CardTitle>
          <CardDescription className="line-clamp-2 text-xs">{creator.bio}</CardDescription>
        </CardHeader>

        <CardContent className="space-y-3">
          {creator.walletAddress ? (
            <div className="flex items-center justify-between rounded-lg border border-border bg-secondary/40 px-3 py-2 text-[11px]">
              <span className="text-muted-foreground">Verified wallet</span>
              <span className="font-mono font-medium text-foreground">
                {shortenAddress(creator.walletAddress, 5)}
              </span>
            </div>
          ) : null}

          <Link
            href={`/creator/${creator.username}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span>Support @{creator.username}</span>
            <ExternalLink aria-hidden="true" className="h-4 w-4" />
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
