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
import { Badge } from "@/components/ui/badge";
import { useDemoStore } from "@/lib/demo/demo-store";
import { getPublicEnv } from "@/lib/config/env";
import { usernameSchema } from "@/lib/validation/schemas";

export function SharingTools() {
  const { state } = useDemoStore();
  const baseUrl = React.useMemo(() => {
    if (typeof window !== "undefined") {
      return window.location.origin;
    }
    return getPublicEnv().NEXT_PUBLIC_APP_URL;
  }, []);

  const safeSlug = usernameSchema.safeParse(state.profile.username).success
    ? state.profile.username
    : "maya-illustrates";

  const paymentUrl = `${baseUrl}/creator/${safeSlug}`;
  const [qrDataUrl, setQrDataUrl] = React.useState<string>("");
  const [feedback, setFeedback] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  React.useEffect(() => {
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

  const embedUrl = `${baseUrl}/embed/${safeSlug}`;
  const embedSnippet = `<a href="${paymentUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-flex;align-items:center;gap:8px;padding:10px 18px;border-radius:8px;background:#0d9488;color:#ffffff;font-family:system-ui,sans-serif;font-size:14px;font-weight:600;text-decoration:none;">Support ${state.profile.displayName.replace(/[<>&"]/g, "")} with USDC</a>`;
  const iframeSnippet = `<iframe src="${embedUrl}" title="Support ${state.profile.displayName.replace(/[<>&"]/g, "")} on CreatorPay" width="380" height="260" style="border:0;border-radius:12px;overflow:hidden;" loading="lazy"></iframe>`;

  const socialTemplates = [
    {
      id: "x",
      platform: "X / Twitter",
      text: `You can now support my work directly with USDC on Solana—zero middleman cuts: ${paymentUrl}`,
    },
    {
      id: "youtube",
      platform: "YouTube / Podcast description",
      text: `Support this channel directly with USDC on Solana via CreatorPay: ${paymentUrl}`,
    },
    {
      id: "github",
      platform: "GitHub README Markdown",
      text: `[![Support on CreatorPay](https://img.shields.io/badge/Support_USDC-CreatorPay-0d9488)](${paymentUrl})`,
    },
  ];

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
          title: `Support ${state.profile.displayName} on CreatorPay`,
          text: `Support ${state.profile.displayName} directly with USDC on Solana.`,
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
    if (!qrDataUrl) {
      setFeedback({ type: "error", text: "QR code is still generating. Try again shortly." });
      return;
    }
    const anchor = document.createElement("a");
    anchor.href = qrDataUrl;
    anchor.download = `creatorpay-${safeSlug}-qr.png`;
    anchor.click();
    setFeedback({ type: "success", text: `Downloaded creatorpay-${safeSlug}-qr.png.` });
  }

  return (
    <div className="space-y-6">
      {feedback ? (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={`flex items-center gap-2 rounded-xl border p-3.5 text-sm ${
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

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Payment Link & Actions */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Your CreatorPay Link</CardTitle>
            <CardDescription>
              Share one clean link everywhere. Never exposes private email or account settings.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-col gap-2 rounded-lg border border-border bg-secondary/40 p-3 sm:flex-row sm:items-center sm:justify-between">
              <span className="truncate font-mono text-xs text-foreground sm:text-sm">
                {paymentUrl}
              </span>
              <Button size="sm" onClick={() => copyText(paymentUrl, "Payment link")}>
                <Copy aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Copy link</span>
              </Button>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <Button variant="outline" onClick={handleWebShare}>
                <Share2 aria-hidden="true" className="h-4 w-4" />
                <span>Share via device</span>
              </Button>
              <Link
                href={`/creator/${safeSlug}`}
                className="inline-flex h-10 min-h-10 items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span>Preview public page</span>
                <ExternalLink aria-hidden="true" className="h-4 w-4" />
              </Link>
            </div>

            {/* Safe Embeddable Button */}
            <div className="space-y-3 border-t border-border pt-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Code2 aria-hidden="true" className="h-4 w-4 text-primary" />
                  <h3 className="text-sm font-semibold text-foreground">
                    Embeddable Payment Button
                  </h3>
                </div>
                <Badge variant="secondary">Safe HTML link</Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                Links directly to your public payment page with zero private query parameters.
              </p>

              <div className="rounded-lg border border-border bg-background p-4">
                <a
                  href={`/creator/${safeSlug}`}
                  className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground"
                >
                  Support {state.profile.displayName} with USDC
                </a>
              </div>

              <pre className="w-full max-w-full overflow-x-auto whitespace-pre-wrap break-all rounded-lg border border-border bg-secondary/40 p-3 font-mono text-xs text-foreground">
                <code>{embedSnippet}</code>
              </pre>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => copyText(embedSnippet, "Embed button HTML")}>
                  <Copy aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>Copy button HTML</span>
                </Button>
                <Button variant="outline" size="sm" onClick={() => copyText(iframeSnippet, "Iframe widget code")}>
                  <Copy aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>Copy iframe widget</span>
                </Button>
                <Link
                  href={`/embed/${safeSlug}`}
                  className="inline-flex h-10 min-h-10 items-center justify-center rounded-md border border-border px-3 text-xs font-medium text-foreground hover:bg-secondary"
                >
                  Open embed view
                </Link>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* QR Code Card */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>QR Code</CardTitle>
            <CardDescription>
              Ideal for livestreams, event slides, stickers, and mobile scans.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center space-y-4">
            <div className="rounded-xl border border-border bg-white p-4">
              {qrDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={qrDataUrl}
                  alt={`QR code linking to ${paymentUrl}`}
                  className="h-52 w-52"
                />
              ) : (
                <div className="flex h-52 w-52 items-center justify-center text-xs text-slate-500">
                  Generating QR...
                </div>
              )}
            </div>
            <p className="text-center font-mono text-xs text-muted-foreground">
              /creator/{safeSlug}
            </p>
            <Button className="w-full" onClick={handleDownloadQr}>
              <Download aria-hidden="true" className="h-4 w-4" />
              <span>Download QR PNG</span>
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Social Media Copy Templates */}
      <Card>
        <CardHeader>
          <CardTitle>Social Media Sharing Templates</CardTitle>
          <CardDescription>Ready-to-paste copy for your bio, video notes, and READMEs.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-3">
          {socialTemplates.map((tpl) => (
            <div
              key={tpl.id}
              className="flex flex-col justify-between gap-3 rounded-lg border border-border bg-background p-4"
            >
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                  {tpl.platform}
                </p>
                <p className="mt-2 break-words text-xs leading-relaxed text-muted-foreground">
                  {tpl.text}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => copyText(tpl.text, `${tpl.platform} text`)}
              >
                <Copy aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Copy text</span>
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
