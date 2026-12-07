"use client";

import * as React from "react";
import Link from "next/link";
import QRCode from "qrcode";
import {
  AlertCircle,
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Share2,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { StatCardSkeleton } from "@/components/shared/loading-skeletons";
import { useDemoStore } from "@/lib/demo/demo-store";
import { getPublicEnv } from "@/lib/config/env";
import { usernameSchema } from "@/lib/validation/schemas";

export function SharingTools() {
  const { state } = useDemoStore();
  const isProd = getPublicEnv().NEXT_PUBLIC_APP_MODE === "production";
  const [prodLoading, setProdLoading] = React.useState(isProd);
  const [prodCreator, setProdCreator] = React.useState<{
    username: string;
    displayName: string;
  } | null>(null);

  React.useEffect(() => {
    if (!isProd) return;
    let active = true;
    fetch("/api/dashboard/profile")
      .then((res) => res.json())
      .then((json) => {
        if (!active) return;
        const p = json.data?.profile;
        if (p?.username) {
          setProdCreator({
            username: p.username,
            displayName: p.display_name ?? p.username,
          });
        }
        setProdLoading(false);
      })
      .catch(() => {
        if (active) setProdLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isProd]);

  const baseUrl = React.useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => getPublicEnv().NEXT_PUBLIC_APP_URL
  );

  const activeUsername = isProd ? (prodCreator?.username ?? "") : state.profile.username;
  const activeDisplayName = isProd
    ? (prodCreator?.displayName ?? "Creator")
    : state.profile.displayName;

  const safeSlug = usernameSchema.safeParse(activeUsername).success ? activeUsername : "";
  const paymentUrl = safeSlug ? `${baseUrl}/creator/${safeSlug}` : "";
  const [qrDataUrl, setQrDataUrl] = React.useState<string>("");
  const [feedback, setFeedback] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  React.useEffect(() => {
    if (!paymentUrl) {
      return;
    }
    let active = true;
    QRCode.toDataURL(paymentUrl, {
      width: 480,
      margin: 2,
      color: {
        dark: "#0f172a",
        light: "#ffffff",
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [paymentUrl]);

  const activeQrDataUrl = paymentUrl ? qrDataUrl : "";

  if (isProd && prodLoading) {
    return <StatCardSkeleton />;
  }

  if (!safeSlug) {
    return (
      <EmptyState
        icon={Share2}
        title="Set up your profile first"
        description="Save a unique username in your creator profile to generate your payment link, QR code, and embed snippets."
        action={
          <Link
            href="/dashboard/profile"
            className="inline-flex h-10 min-h-10 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Edit Profile
          </Link>
        }
      />
    );
  }

  const embedUrl = `${baseUrl}/embed/${safeSlug}`;
  const cleanName = activeDisplayName.replace(/[<>&"]/g, "");
  const embedSnippet = `<a href="${paymentUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-flex;align-items:center;gap:8px;padding:10px 18px;border-radius:8px;background:#0d9488;color:#ffffff;font-family:Lato,system-ui,sans-serif;font-size:14px;font-weight:600;text-decoration:none;">Support ${cleanName} with USDC</a>`;
  const iframeSnippet = `<iframe src="${embedUrl}" title="Support ${cleanName} on CreatorPay" width="380" height="260" style="border:0;border-radius:10px;overflow:hidden;" loading="lazy"></iframe>`;

  async function copyText(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      setFeedback({ type: "success", text: `${label} copied to clipboard.` });
    } catch {
      setFeedback({
        type: "error",
        text: `Could not access clipboard automatically. Please copy the ${label.toLowerCase()} manually.`,
      });
    }
  }

  async function handleWebShare() {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: `Support ${activeDisplayName} on CreatorPay`,
          text: `Support ${activeDisplayName} directly with USDC on Solana.`,
          url: paymentUrl,
        });
        setFeedback({ type: "success", text: "Share sheet opened." });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }
      }
    }
    await copyText(paymentUrl, "Payment link");
  }

  function handleDownloadQr() {
    if (!activeQrDataUrl) {
      setFeedback({ type: "error", text: "QR code is still generating. Try again shortly." });
      return;
    }
    const anchor = document.createElement("a");
    anchor.href = activeQrDataUrl;
    anchor.download = `creatorpay-${safeSlug}-qr.png`;
    anchor.click();
    setFeedback({ type: "success", text: `Downloaded creatorpay-${safeSlug}-qr.png.` });
  }

  return (
    <div className="space-y-6">
      {feedback ? (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={`flex items-center gap-2 rounded-lg border p-3.5 text-sm ${
            feedback.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/60 dark:text-rose-300"
              : "border-primary/30 bg-accent/60 text-accent-foreground"
          }`}
        >
          {feedback.type === "error" ? (
            <AlertCircle aria-hidden="true" className="h-4 w-4 shrink-0" />
          ) : (
            <Check aria-hidden="true" className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Your CreatorPay Link</CardTitle>
            <CardDescription>
              Share your payment page link anywhere. Private account emails are never exposed.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex min-w-0 flex-col gap-2 rounded-lg border border-border bg-secondary/40 p-3 sm:flex-row sm:items-center sm:justify-between">
              <span className="min-w-0 truncate text-sm font-medium text-foreground">{paymentUrl}</span>
              <Button size="sm" onClick={() => void copyText(paymentUrl, "Payment link")}>
                <Copy aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Copy Payment Link</span>
              </Button>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <Button variant="outline" onClick={() => void handleWebShare()}>
                <Share2 aria-hidden="true" className="h-4 w-4" />
                <span>Share Link</span>
              </Button>
              <Link
                href={`/creator/${safeSlug}`}
                className="inline-flex h-10 min-h-10 items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span>Preview Payment Page</span>
                <ExternalLink aria-hidden="true" className="h-4 w-4" />
              </Link>
            </div>

            <div className="space-y-3 border-t border-border pt-4">
              <div className="flex items-center gap-2">
                <Code2 aria-hidden="true" className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-semibold text-foreground">
                  Embeddable Payment Button
                </h3>
              </div>
              <p className="text-xs text-muted-foreground">
                Add a direct support button or card widget to your website or GitHub README.
              </p>

              <div className="rounded-lg border border-border bg-background p-4">
                <a
                  href={`/creator/${safeSlug}`}
                  className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground"
                >
                  Support {activeDisplayName} with USDC
                </a>
              </div>

              <pre className="w-full max-w-full overflow-x-auto whitespace-pre-wrap break-all rounded-lg border border-border bg-secondary/40 p-3 font-mono text-xs text-foreground">
                <code>{embedSnippet}</code>
              </pre>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void copyText(embedSnippet, "Embed button HTML")}
                >
                  <Copy aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>Copy Embed Button</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void copyText(iframeSnippet, "Iframe widget code")}
                >
                  <Copy aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>Copy Iframe Code</span>
                </Button>
                <Link
                  href={`/embed/${safeSlug}`}
                  className="inline-flex h-10 min-h-10 items-center justify-center rounded-md border border-border px-3 text-xs font-medium text-foreground hover:bg-secondary"
                >
                  Open Embed Preview
                </Link>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>QR Code</CardTitle>
            <CardDescription>
              Ideal for livestreams, slides, and mobile scans.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center space-y-4">
            <div className="rounded-lg border border-border bg-white p-4">
              {activeQrDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={activeQrDataUrl}
                  alt={`QR code linking to ${paymentUrl}`}
                  className="h-52 w-52"
                />
              ) : (
                <div className="flex h-52 w-52 items-center justify-center text-xs text-slate-500">
                  Generating QR code...
                </div>
              )}
            </div>
            <p className="text-center text-xs text-muted-foreground">/creator/{safeSlug}</p>
            <Button className="w-full" onClick={handleDownloadQr} disabled={!activeQrDataUrl}>
              <Download aria-hidden="true" className="h-4 w-4" />
              <span>Download QR Code</span>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
