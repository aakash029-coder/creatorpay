"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  EyeOff,
  Flag,
  FlaskConical,
  Globe,
  Loader2,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { useClient, useSendTransaction } from "@solana/react";
import { useConnectedWallet, useSignMessage } from "@solana/kit-plugin-wallet/react";
import { WalletConnector } from "@/components/wallet/wallet-connector";
import type { BrowserSolanaClient } from "@/lib/solana/client";
import { getExplorerTxUrl, getSolanaNetworkConfig } from "@/lib/solana/config";
import { buildUsdcTransferPlan, mapSolanaWalletError } from "@/lib/solana/usdc";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { UsdcAmount } from "@/components/shared/usdc-amount";
import { PaymentStatusBadge } from "@/components/shared/payment-status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import type { PublicCreatorPayload } from "@/lib/db/types";
import { useDemoStore } from "@/lib/demo/demo-store";
import { formatUsdcFromBaseUnits, parseUsdcToBaseUnits, shortenAddress } from "@/lib/money/usdc";
import { abuseReportSchema, buildMembershipCancelMessage } from "@/lib/validation/schemas";
import { cn } from "@/lib/utils";

export function PublicCreatorPage({
  requestedUsername,
  mode = "demo",
  serverCreator,
}: {
  requestedUsername: string;
  mode?: "demo" | "production";
  serverCreator?: PublicCreatorPayload | null;
}) {
  const { state, hydrated, revision } = useDemoStore();
  if (mode === "production") {
    if (!serverCreator) {
      return (
        <div className="mx-auto max-w-xl px-4 py-20 sm:px-6">
          <EmptyState
            icon={EyeOff}
            headingLevel="h1"
            title="Creator page not found"
            description={`No public creator page exists at /creator/${requestedUsername}.`}
            action={
              <Link
                href="/"
                className="inline-flex h-10 min-h-10 items-center justify-center rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-secondary"
              >
                Return home
              </Link>
            }
          />
        </div>
      );
    }

    const mappedState: ReturnType<typeof useDemoStore>["state"] = {
      profile: {
        username: serverCreator.username,
        displayName: serverCreator.displayName,
        category: serverCreator.category,
        bio: serverCreator.bio,
        avatarUrl: serverCreator.avatarUrl ?? "",
        coverUrl: serverCreator.coverUrl ?? "",
        websiteUrl: serverCreator.websiteUrl ?? "",
        instagramUrl: serverCreator.instagramUrl ?? "",
        youtubeUrl: serverCreator.youtubeUrl ?? "",
        xUrl: serverCreator.xUrl ?? "",
        walletAddress: serverCreator.walletAddress ?? "",
        walletState: serverCreator.walletAddress ? "verified" : "disconnected",
        networkLabel:
          serverCreator.network === "solana:mainnet" ? "Solana Mainnet" : "Solana Devnet",
        isPublic: true,
      },
      tipConfig: {
        tipsEnabled: serverCreator.paymentPage.tipsEnabled,
        minAmountBaseUnits: BigInt(serverCreator.paymentPage.minAmountBaseUnits),
        maxAmountBaseUnits: BigInt(serverCreator.paymentPage.maxAmountBaseUnits),
        defaultAmountBaseUnits: BigInt(serverCreator.paymentPage.defaultAmountBaseUnits),
        supportMessage: serverCreator.paymentPage.supportMessage,
        showRecentTransactions: serverCreator.paymentPage.showRecentTransactions,
        presets: serverCreator.paymentPage.presets.map((p) => ({
          id: p.id,
          label: p.label,
          amountBaseUnits: BigInt(p.amountBaseUnits),
        })),
      },
      memberships: serverCreator.membershipPlans.map((m) => ({
        id: m.id,
        name: m.name,
        description: m.description,
        monthlyAmountBaseUnits: BigInt(m.monthlyAmountBaseUnits),
        benefits: m.benefits,
        imageUrl: m.imageUrl ?? "",
        isActive: true,
      })),
      payments: serverCreator.recentPayments.map((p) => ({
        id: p.id,
        supporterWallet: p.supporterWallet ?? "Supporter",
        amountBaseUnits: BigInt(p.amountBaseUnits),
        paymentType: p.paymentType,
        status: "confirmed" as const,
        signature: p.transactionSignature ?? "",
        note: p.note ?? undefined,
        createdAt: p.confirmedAt ?? new Date().toISOString(),
      })),
      supporterMemberships: [],
      notifications: [],
      earningsSeries: [],
    };

    return (
      <PublicCreatorPageInner
        key={`prod-${serverCreator.username}`}
        requestedUsername={requestedUsername}
        state={mappedState}
        hydrated={true}
        isDemo={false}
      />
    );
  }

  return (
    <PublicCreatorPageInner
      key={`${hydrated}-${revision}`}
      requestedUsername={requestedUsername}
      state={state}
      hydrated={hydrated}
      isDemo={true}
    />
  );
}

interface SupporterMembershipStatusItem {
  id: string;
  membershipPlanId?: string;
  tierName: string;
  monthlyAmountBaseUnits: string;
  lastPaymentAt: string;
  suggestedRenewalAt: string;
  status: "active" | "due_for_renewal" | "cancelled";
}

function PublicCreatorPageInner({
  requestedUsername,
  state,
  hydrated,
  isDemo,
}: {
  requestedUsername: string;
  state: ReturnType<typeof useDemoStore>["state"];
  hydrated: boolean;
  isDemo: boolean;
}) {
  const { cancelDemoMembership } = useDemoStore();
  const normalizedSlug = requestedUsername.toLowerCase();

  const matchesDemoCreator = normalizedSlug === state.profile.username.toLowerCase();
  const isAvailable = matchesDemoCreator && state.profile.isPublic;

  const [mode, setMode] = React.useState<"tip" | "membership">("tip");
  const [selectedAmountBaseUnits, setSelectedAmountBaseUnits] = React.useState<bigint>(
    state.tipConfig.defaultAmountBaseUnits
  );
  const [customAmountText, setCustomAmountText] = React.useState(
    formatUsdcFromBaseUnits(state.tipConfig.defaultAmountBaseUnits, { minimumFractionDigits: 0 })
  );
  const [selectedTierId, setSelectedTierId] = React.useState<string>(
    state.memberships.find((m) => m.isActive)?.id ?? ""
  );
  const client = useClient<BrowserSolanaClient>();
  const connected = useConnectedWallet(client);
  const sendTransaction = useSendTransaction(client);
  const signMessageAction = useSignMessage(client);
  const networkCfg = React.useMemo(() => getSolanaNetworkConfig(), []);

  const [supporterNote, setSupporterNote] = React.useState("");
  const [walletDemoConnected, setWalletDemoConnected] = React.useState(false);
  const [copiedAddress, setCopiedAddress] = React.useState(false);
  const [amountError, setAmountError] = React.useState<string | null>(null);
  const [demoReviewMsg, setDemoReviewMsg] = React.useState<string | null>(null);
  const [livePhase, setLivePhase] = React.useState<
    "idle" | "creating_intent" | "awaiting_wallet" | "verifying" | "confirmed" | "error"
  >("idle");
  const [liveError, setLiveError] = React.useState<string | null>(null);
  const [confirmedReceipt, setConfirmedReceipt] = React.useState<{
    intentId: string;
    explorerUrl: string;
    signature: string;
  } | null>(null);

  // Supporter membership status & manual cancellation state
  const [membershipStatuses, setMembershipStatuses] = React.useState<
    SupporterMembershipStatusItem[]
  >([]);
  const [membershipLoading, setMembershipLoading] = React.useState(false);
  const [membershipError, setMembershipError] = React.useState<string | null>(null);
  const [confirmCancelId, setConfirmCancelId] = React.useState<string | null>(null);
  const [cancellingId, setCancellingId] = React.useState<string | null>(null);
  const [cancelSuccessMsg, setCancelSuccessMsg] = React.useState<string | null>(null);

  // Public abuse report form state
  const [reportOpen, setReportOpen] = React.useState(false);
  const [reportReason, setReportReason] = React.useState("Impersonation or fake creator");
  const [reportNote, setReportNote] = React.useState("");
  const [reportSubmitting, setReportSubmitting] = React.useState(false);
  const [reportFeedback, setReportFeedback] = React.useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const activeSupporterWallet = connected?.account.address ?? null;

  const fetchSupporterMembershipStatus = React.useCallback(async () => {
    if (isDemo || !activeSupporterWallet || !state.profile.username) {
      return;
    }
    setMembershipLoading(true);
    setMembershipError(null);
    try {
      const qs = new URLSearchParams({
        creatorUsername: state.profile.username,
        supporterWallet: activeSupporterWallet,
      });
      const res = await fetch(`/api/public/memberships/status?${qs.toString()}`);
      const json = (await res.json()) as {
        ok: boolean;
        data?: { memberships?: SupporterMembershipStatusItem[] };
        error?: { message: string };
      };
      if (!res.ok || !json.ok) {
        setMembershipError(json.error?.message ?? "Could not check membership status.");
        return;
      }
      setMembershipStatuses(json.data?.memberships ?? []);
    } catch {
      setMembershipError("Could not reach membership status endpoint.");
    } finally {
      setMembershipLoading(false);
    }
  }, [isDemo, activeSupporterWallet, state.profile.username]);

  React.useEffect(() => {
    if (isDemo || !activeSupporterWallet || !state.profile.username) {
      return;
    }
    let active = true;
    const qs = new URLSearchParams({
      creatorUsername: state.profile.username,
      supporterWallet: activeSupporterWallet,
    });
    fetch(`/api/public/memberships/status?${qs.toString()}`)
      .then((res) => res.json())
      .then((json: { ok?: boolean; data?: { memberships?: SupporterMembershipStatusItem[] } }) => {
        if (!active) return;
        if (json.ok) {
          setMembershipStatuses(json.data?.memberships ?? []);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isDemo, activeSupporterWallet, state.profile.username]);

  if (!hydrated) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
        <div className="h-64 animate-pulse rounded-xl border border-border bg-card" />
      </div>
    );
  }

  if (!isAvailable) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 sm:px-6">
        <EmptyState
          icon={EyeOff}
          headingLevel="h1"
          title={matchesDemoCreator ? "Creator page is currently hidden" : "Creator page not found"}
          description={
            matchesDemoCreator
              ? "This creator has temporarily turned off public visibility for their page."
              : `No public Demo Mode creator page exists at /creator/${requestedUsername}.`
          }
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link
                href={`/creator/${state.profile.username}`}
                className="inline-flex h-10 min-h-10 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Open demo creator (@{state.profile.username})
              </Link>
              <Link
                href="/"
                className="inline-flex h-10 min-h-10 items-center justify-center rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-secondary"
              >
                Return home
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  const activeTiers = state.memberships.filter((m) => m.isActive);
  const selectedTier = activeTiers.find((m) => m.id === selectedTierId) ?? activeTiers[0] ?? null;

  const checkoutAmountBaseUnits =
    mode === "membership" && selectedTier
      ? selectedTier.monthlyAmountBaseUnits
      : selectedAmountBaseUnits;

  const suggestedRenewalDate = (() => {
    const d = new Date("2026-12-06T00:00:00Z");
    d.setUTCDate(d.getUTCDate() + 30);
    return d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
  })();

  function handleCustomAmountChange(val: string) {
    setCustomAmountText(val);
    setAmountError(null);
    setDemoReviewMsg(null);
    const cleaned = val.trim();
    if (!cleaned) {
      setAmountError("Enter a USDC amount.");
      return;
    }
    try {
      const units = parseUsdcToBaseUnits(cleaned);
      if (units < state.tipConfig.minAmountBaseUnits) {
        setAmountError(
          `Minimum tip is $${formatUsdcFromBaseUnits(state.tipConfig.minAmountBaseUnits)} USDC.`
        );
        return;
      }
      if (units > state.tipConfig.maxAmountBaseUnits) {
        setAmountError(
          `Maximum tip is $${formatUsdcFromBaseUnits(state.tipConfig.maxAmountBaseUnits)} USDC.`
        );
        return;
      }
      setSelectedAmountBaseUnits(units);
    } catch (err) {
      setAmountError(err instanceof Error ? err.message : "Enter a valid USDC amount.");
    }
  }

  async function copyRecipientWallet() {
    try {
      await navigator.clipboard.writeText(state.profile.walletAddress);
      setCopiedAddress(true);
      window.setTimeout(() => setCopiedAddress(false), 2000);
    } catch {
      setCopiedAddress(false);
    }
  }

  function handlePreviewApprove() {
    if (mode === "tip" && amountError) return;
    setDemoReviewMsg(
      `Demo Mode only: no real transaction was sent. In live Solana Devnet mode, your connected Wallet Standard wallet requests approval for a $${formatUsdcFromBaseUnits(
        checkoutAmountBaseUnits
      )} USDC TransferChecked payment directly to ${shortenAddress(state.profile.walletAddress, 6)}.`
    );
  }

  async function handleLiveUsdcPayment() {
    if (!connected?.account || !networkCfg.paymentsEnabled) return;
    if (mode === "tip" && amountError) return;

    setLiveError(null);
    setConfirmedReceipt(null);
    setLivePhase("creating_intent");

    try {
      const intentRes = await fetch("/api/payments/intent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          creatorUsername: state.profile.username,
          paymentType: mode,
          amountBaseUnits: checkoutAmountBaseUnits.toString(),
          membershipPlanId: mode === "membership" ? selectedTier?.id : undefined,
          supporterWallet: connected.account.address,
          note: supporterNote.trim() || undefined,
        }),
      });

      const intentJson = (await intentRes.json()) as {
        ok: boolean;
        data?: {
          intentId: string;
          destinationWallet: string;
          amountBaseUnits: string;
          network: "solana:devnet" | "solana:mainnet";
        };
        error?: { message: string };
      };

      if (!intentRes.ok || !intentJson.ok || !intentJson.data) {
        setLivePhase("error");
        setLiveError(intentJson.error?.message ?? "Could not initialize payment.");
        return;
      }

      const intent = intentJson.data;
      setLivePhase("awaiting_wallet");

      const plan = await buildUsdcTransferPlan({
        payerSigner: client.payer,
        supporterWallet: connected.account.address,
        creatorWallet: intent.destinationWallet,
        amountBaseUnits: BigInt(intent.amountBaseUnits),
        network: intent.network,
      });

      const txResult = await sendTransaction.dispatchAsync(plan);
      const txSignature = txResult.context.signature;

      setLivePhase("verifying");

      for (let attempt = 0; attempt < 4; attempt += 1) {
        const verifyRes = await fetch("/api/payments/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            intentId: intent.intentId,
            transactionSignature: txSignature,
          }),
        });

        const verifyJson = (await verifyRes.json()) as {
          ok: boolean;
          data?: {
            status: string;
            retryable?: boolean;
            explorerUrl?: string;
            transactionSignature?: string;
          };
          error?: { message: string };
        };

        if (verifyRes.ok && verifyJson.data?.status === "confirmed") {
          setLivePhase("confirmed");
          setConfirmedReceipt({
            intentId: intent.intentId,
            explorerUrl: verifyJson.data.explorerUrl ?? "#",
            signature: txSignature,
          });
          if (mode === "membership") {
            void fetchSupporterMembershipStatus();
          }
          return;
        }

        if (verifyRes.status === 202 && verifyJson.data?.retryable) {
          await new Promise((r) => setTimeout(r, 2000));
          continue;
        }

        setLivePhase("error");
        setLiveError(verifyJson.error?.message ?? "Transaction verification failed.");
        return;
      }

      setLivePhase("error");
      setLiveError(
        "Transaction was submitted to Solana but confirmation timed out. Check your receipt link shortly."
      );
    } catch (err) {
      const mapped = mapSolanaWalletError(err);
      setLivePhase("error");
      setLiveError(mapped.message);
    }
  }

  async function handleConfirmCancelMembership(item: SupporterMembershipStatusItem) {
    setMembershipError(null);
    setCancelSuccessMsg(null);

    if (isDemo) {
      cancelDemoMembership(item.id);
      setConfirmCancelId(null);
      setCancelSuccessMsg(`Demo membership "${item.tierName}" marked cancelled locally.`);
      return;
    }

    if (!activeSupporterWallet) {
      setMembershipError("Connect your Solana wallet to verify cancellation.");
      return;
    }

    setCancellingId(item.id);
    try {
      const timestampIso = new Date().toISOString();
      const message = buildMembershipCancelMessage({
        supporterMembershipId: item.id,
        supporterWallet: activeSupporterWallet,
        timestampIso,
      });

      const sigBytes = await signMessageAction.dispatchAsync(
        new TextEncoder().encode(message)
      );
      const signatureBase64 = btoa(String.fromCharCode(...sigBytes));

      const res = await fetch("/api/public/memberships/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supporterMembershipId: item.id,
          supporterWallet: activeSupporterWallet,
          signatureBase64,
          timestampIso,
        }),
      });
      const json = (await res.json()) as { ok: boolean; error?: { message: string } };
      if (!res.ok || !json.ok) {
        setMembershipError(json.error?.message ?? "Could not cancel membership.");
        return;
      }

      setConfirmCancelId(null);
      setCancelSuccessMsg(
        `Cancelled "${item.tierName}". CreatorPay never performs automatic recurring debits.`
      );
      await fetchSupporterMembershipStatus();
    } catch (err) {
      const mapped = mapSolanaWalletError(err);
      setMembershipError(mapped.message);
    } finally {
      setCancellingId(null);
    }
  }

  async function handleSubmitAbuseReport(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setReportFeedback(null);

    const parsed = abuseReportSchema.safeParse({
      creatorUsername: state.profile.username,
      reason: reportReason,
      note: reportNote.trim() || undefined,
    });
    if (!parsed.success) {
      setReportFeedback({
        type: "error",
        message: parsed.error.issues[0]?.message ?? "Check your report details.",
      });
      return;
    }

    setReportSubmitting(true);
    try {
      const res = await fetch("/api/public/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: { mode?: string };
        error?: { message: string };
      };
      if (!res.ok || !json.ok) {
        setReportFeedback({
          type: "error",
          message: json.error?.message ?? "Could not submit report right now.",
        });
        return;
      }
      setReportNote("");
      setReportFeedback({
        type: "success",
        message:
          json.data?.mode === "demo"
            ? "Demo Mode: Report validated locally (no database entry created)."
            : "Report submitted confidentially for moderator review. Thank you.",
      });
    } catch {
      setReportFeedback({
        type: "error",
        message: "Network error while sending report.",
      });
    } finally {
      setReportSubmitting(false);
    }
  }

  const displayedSupporterMemberships: SupporterMembershipStatusItem[] = isDemo
    ? state.supporterMemberships.map((m) => ({
        id: m.id,
        tierName: m.tierName,
        monthlyAmountBaseUnits: m.monthlyAmountBaseUnits.toString(),
        lastPaymentAt: m.lastPaymentAt,
        suggestedRenewalAt: m.suggestedRenewalAt,
        status: m.status,
      }))
    : activeSupporterWallet
      ? membershipStatuses
      : [];

  const confirmedPublicHistory = state.payments.filter((p) => p.status === "confirmed");

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      {/* Profile Header */}
      <Card className="overflow-hidden">
        {state.profile.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={state.profile.coverUrl}
            alt={`${state.profile.displayName} cover`}
            className="h-36 w-full object-cover sm:h-44"
          />
        ) : null}

        <CardHeader className={state.profile.coverUrl ? "-mt-10 space-y-4" : "space-y-4 pt-6"}>
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex min-w-0 items-center gap-4">
              {state.profile.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={state.profile.avatarUrl}
                  alt={state.profile.displayName}
                  className="h-16 w-16 shrink-0 rounded-full border-2 border-card object-cover sm:h-20 sm:w-20"
                />
              ) : (
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-2 border-card bg-primary text-lg font-semibold text-primary-foreground sm:h-20 sm:w-20 sm:text-xl">
                  {state.profile.displayName.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                  {state.profile.displayName}
                </h1>
                <p className="text-sm text-muted-foreground">
                  @{state.profile.username} &middot; {state.profile.category}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isDemo ? (
                <Badge variant="warning">
                  <FlaskConical aria-hidden="true" className="h-3.5 w-3.5" />
                  Preview Page
                </Badge>
              ) : null}
              <Badge variant="success">
                <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" />
                Direct USDC
              </Badge>
            </div>
          </div>

          {state.profile.bio ? (
            <p className="max-w-2xl text-sm leading-relaxed text-foreground sm:text-base">
              {state.profile.bio}
            </p>
          ) : null}

          {[
            { label: "Website", url: state.profile.websiteUrl },
            { label: "X", url: state.profile.xUrl },
            { label: "YouTube", url: state.profile.youtubeUrl },
            { label: "Instagram", url: state.profile.instagramUrl },
          ].some((s) => Boolean(s.url)) ? (
            <div className="flex flex-wrap gap-2">
              {[
                { label: "Website", url: state.profile.websiteUrl },
                { label: "X", url: state.profile.xUrl },
                { label: "YouTube", url: state.profile.youtubeUrl },
                { label: "Instagram", url: state.profile.instagramUrl },
              ]
                .filter((s) => Boolean(s.url))
                .map((social) => (
                  <a
                    key={social.label}
                    href={social.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Globe aria-hidden="true" className="h-3.5 w-3.5 text-primary" />
                    <span>{social.label}</span>
                  </a>
                ))}
            </div>
          ) : null}
        </CardHeader>
      </Card>

      {/* Main Mobile-First Payment Grid */}
      <div className="mt-6 grid grid-cols-1 gap-[clamp(1rem,2.4vw,1.5rem)] md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        {/* Left: Tip / Membership Checkout */}
        <Card className="glass-surface min-w-0">
          <CardHeader>
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Support options">
              <Button
                role="tab"
                aria-selected={mode === "tip"}
                variant={mode === "tip" ? "default" : "outline"}
                onClick={() => {
                  setMode("tip");
                  setDemoReviewMsg(null);
                }}
              >
                One-time Tip
              </Button>
              <Button
                role="tab"
                aria-selected={mode === "membership"}
                variant={mode === "membership" ? "default" : "outline"}
                onClick={() => {
                  setMode("membership");
                  setDemoReviewMsg(null);
                }}
                disabled={activeTiers.length === 0}
              >
                Monthly Membership ({activeTiers.length})
              </Button>
            </div>
            <CardDescription className="pt-2">{state.tipConfig.supportMessage}</CardDescription>
          </CardHeader>

          <CardContent className="space-y-5">
            {mode === "tip" ? (
              state.tipConfig.tipsEnabled ? (
                <>
                  <div>
                    <Label className="mb-2">Choose a USDC tip</Label>
                    <div className="grid grid-cols-3 gap-2.5">
                      {state.tipConfig.presets.map((preset) => {
                        const active = selectedAmountBaseUnits === preset.amountBaseUnits;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => {
                              setSelectedAmountBaseUnits(preset.amountBaseUnits);
                              setCustomAmountText(
                                formatUsdcFromBaseUnits(preset.amountBaseUnits, {
                                  minimumFractionDigits: 0,
                                })
                              );
                              setAmountError(null);
                              setDemoReviewMsg(null);
                            }}
                            className={cn(
                              "flex min-h-14 min-w-0 flex-col items-center justify-center rounded-lg border px-2 py-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                              active
                                ? "border-primary bg-accent text-accent-foreground"
                                : "border-border bg-background text-foreground hover:bg-secondary"
                            )}
                          >
                            <UsdcAmount
                              baseUnits={preset.amountBaseUnits}
                              showCurrency={false}
                              minimumFractionDigits={0}
                              className="text-base font-semibold"
                            />
                            <span className="text-[11px] text-muted-foreground">
                              {preset.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="custom-usdc-amount">Or enter custom amount (USDC)</Label>
                    <Input
                      id="custom-usdc-amount"
                      inputMode="decimal"
                      className="tabular-nums"
                      value={customAmountText}
                      onChange={(e) => handleCustomAmountChange(e.target.value)}
                      aria-invalid={Boolean(amountError)}
                    />
                    <p className="text-xs tabular-nums text-muted-foreground">
                      Allowed: ${formatUsdcFromBaseUnits(state.tipConfig.minAmountBaseUnits)} – $
                      {formatUsdcFromBaseUnits(state.tipConfig.maxAmountBaseUnits)} USDC
                    </p>
                    {amountError ? (
                      <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                        {amountError}
                      </p>
                    ) : null}
                  </div>
                </>
              ) : (
                <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                  One-time tips are disabled by this creator. Switch to Monthly Membership to
                  support them.
                </p>
              )
            ) : (
              <div className="space-y-3">
                <Label>Select a manual monthly membership tier</Label>
                {activeTiers.map((tier) => {
                  const selected = selectedTier?.id === tier.id;
                  return (
                    <button
                      key={tier.id}
                      type="button"
                      onClick={() => {
                        setSelectedTierId(tier.id);
                        setDemoReviewMsg(null);
                      }}
                      className={cn(
                        "w-full rounded-xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        selected
                          ? "border-primary bg-accent/50"
                          : "border-border bg-background hover:bg-secondary/50"
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-foreground">{tier.name}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">{tier.description}</p>
                        </div>
                        <UsdcAmount
                          baseUnits={tier.monthlyAmountBaseUnits}
                          className="shrink-0 text-sm font-semibold"
                        />
                      </div>
                      <ul className="mt-2.5 space-y-1 text-xs text-muted-foreground">
                        {tier.benefits.map((b) => (
                          <li key={b}>&bull; {b}</li>
                        ))}
                      </ul>
                    </button>
                  );
                })}

                <div className="flex items-start gap-2 rounded-lg border border-border bg-secondary/40 p-3 text-xs text-muted-foreground">
                  <CalendarClock aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span>
                    <strong className="text-foreground">Manual monthly renewal:</strong> No
                    automatic recurring charges. Next suggested renewal date if approved today:{" "}
                    <strong className="text-foreground">{suggestedRenewalDate}</strong>.
                  </span>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="supporter-note">Optional note for {state.profile.displayName}</Label>
              <Textarea
                id="supporter-note"
                placeholder="Say thanks or share what you enjoyed..."
                value={supporterNote}
                onChange={(e) => setSupporterNote(e.target.value)}
                maxLength={280}
                rows={2}
              />
            </div>

            {/* Recipient & Exact Payment Information */}
            <div className="space-y-2 rounded-xl border border-border bg-secondary/40 p-4 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Recipient wallet</span>
                <button
                  type="button"
                  onClick={copyRecipientWallet}
                  className="inline-flex items-center gap-1.5 font-mono font-medium text-foreground hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span>{shortenAddress(state.profile.walletAddress, 6)}</span>
                  <Copy aria-hidden="true" className="h-3 w-3" />
                  {copiedAddress ? <span className="text-primary">Copied</span> : null}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Exact amount</span>
                <UsdcAmount
                  baseUnits={checkoutAmountBaseUnits}
                  className="text-sm font-semibold text-foreground"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Network</span>
                <span className="font-medium text-foreground">{state.profile.networkLabel}</span>
              </div>
            </div>

            {/* Wallet Connect & Approval Controls */}
            {isDemo ? (
              <div className="space-y-2.5">
                {!walletDemoConnected ? (
                  <Button
                    size="lg"
                    className="w-full"
                    onClick={() => {
                      setWalletDemoConnected(true);
                      setDemoReviewMsg(null);
                    }}
                  >
                    <Wallet aria-hidden="true" className="h-4 w-4" />
                    <span>Connect Wallet</span>
                  </Button>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between rounded-lg border border-primary/30 bg-accent/40 px-3 py-2 text-xs">
                      <span className="font-medium text-accent-foreground">
                        Preview Wallet Connected
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setWalletDemoConnected(false);
                          setDemoReviewMsg(null);
                        }}
                        className="font-medium text-primary underline-offset-2 hover:underline"
                      >
                        Disconnect
                      </button>
                    </div>
                    <Button
                      size="lg"
                      className="w-full"
                      disabled={
                        mode === "tip" && (!state.tipConfig.tipsEnabled || Boolean(amountError))
                      }
                      onClick={handlePreviewApprove}
                    >
                      <Check aria-hidden="true" className="h-4 w-4" />
                      <span>
                        Send $
                        {formatUsdcFromBaseUnits(checkoutAmountBaseUnits, {
                          minimumFractionDigits: 0,
                        })}{" "}
                        USDC (Preview)
                      </span>
                    </Button>
                  </div>
                )}

                {demoReviewMsg ? (
                  <div
                    role="status"
                    className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/60 dark:text-amber-200"
                  >
                    <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{demoReviewMsg}</span>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="space-y-3">
                <WalletConnector mode="production" />

                {!state.profile.walletAddress ? (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/60 dark:text-amber-200"
                  >
                    <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      This creator has not verified a Solana payout wallet for{" "}
                      {networkCfg.clusterLabel} yet.
                    </span>
                  </div>
                ) : (
                  <Button
                    size="lg"
                    className="w-full"
                    disabled={
                      !connected?.account ||
                      !networkCfg.paymentsEnabled ||
                      livePhase === "creating_intent" ||
                      livePhase === "awaiting_wallet" ||
                      livePhase === "verifying" ||
                      (mode === "tip" && (!state.tipConfig.tipsEnabled || Boolean(amountError)))
                    }
                    onClick={() => void handleLiveUsdcPayment()}
                  >
                    {livePhase === "creating_intent" ||
                    livePhase === "awaiting_wallet" ||
                    livePhase === "verifying" ? (
                      <>
                        <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                        <span>
                          {livePhase === "creating_intent"
                            ? "Preparing payment..."
                            : livePhase === "awaiting_wallet"
                              ? "Approve in wallet..."
                              : "Verifying on Solana..."}
                        </span>
                      </>
                    ) : (
                      <>
                        <Check aria-hidden="true" className="h-4 w-4" />
                        <span>
                          Send $
                          {formatUsdcFromBaseUnits(checkoutAmountBaseUnits, {
                            minimumFractionDigits: 0,
                          })}{" "}
                          USDC
                        </span>
                      </>
                    )}
                  </Button>
                )}

                {liveError ? (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/60 dark:text-rose-300"
                  >
                    <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{liveError}</span>
                  </div>
                ) : null}

                {livePhase === "confirmed" && confirmedReceipt ? (
                  <div
                    role="status"
                    className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/60 dark:text-emerald-200"
                  >
                    <p className="flex items-center gap-1.5 font-semibold">
                      <CheckCircle2 aria-hidden="true" className="h-4 w-4" />
                      <span>Payment verified on {networkCfg.clusterLabel}!</span>
                    </p>
                    <div className="flex flex-wrap gap-3">
                      <a
                        href={confirmedReceipt.explorerUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium underline underline-offset-2"
                      >
                        <span>Solana Explorer</span>
                        <ExternalLink aria-hidden="true" className="h-3 w-3" />
                      </a>
                      <Link
                        href={`/receipt/${confirmedReceipt.intentId}`}
                        className="font-medium underline underline-offset-2"
                      >
                        View Receipt
                      </Link>
                    </div>
                  </div>
                ) : null}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right: Trust Details & Public Transaction History */}
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Direct USDC Guarantee</CardTitle>
              <CardDescription>
                CreatorPay coordinates payment setup and verification without holding funds.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5 text-xs text-muted-foreground">
              <p>&bull; Funds move peer-to-peer to the creator&apos;s verified Solana wallet.</p>
              <p>&bull; Genuine USDC mint enforced (look-alike tokens rejected).</p>
              <p>&bull; Every payment requires explicit supporter wallet approval.</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {isDemo ? "Recent Support (Sample)" : "Recent Verified Support"}
              </CardTitle>
              <CardDescription>
                {state.tipConfig.showRecentTransactions
                  ? isDemo
                    ? "Sample receipts shown in local preview mode."
                    : "Verified on-chain USDC payments enabled by this creator."
                  : "This creator has hidden public transaction history."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {state.tipConfig.showRecentTransactions ? (
                confirmedPublicHistory.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                    No verified payments recorded yet.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {confirmedPublicHistory.slice(0, 4).map((p) => (
                      <div
                        key={p.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background p-3 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-mono text-foreground">
                            {shortenAddress(p.supporterWallet, 4)}
                          </p>
                          {p.note ? (
                            <p className="mt-0.5 text-muted-foreground">&ldquo;{p.note}&rdquo;</p>
                          ) : null}
                          {!isDemo && p.signature ? (
                            <div className="mt-1 flex flex-wrap items-center gap-2.5 text-[11px]">
                              <a
                                href={getExplorerTxUrl(p.signature, networkCfg.network)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-medium text-primary underline-offset-2 hover:underline"
                              >
                                <span>Solana Explorer</span>
                                <ExternalLink aria-hidden="true" className="h-3 w-3" />
                              </a>
                              <Link
                                href={`/receipt/${p.id}`}
                                className="text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
                              >
                                Receipt
                              </Link>
                            </div>
                          ) : null}
                        </div>
                        <div className="text-right">
                          <UsdcAmount baseUnits={p.amountBaseUnits} className="font-semibold" />
                          <div className="mt-1">
                            <PaymentStatusBadge status={p.status} />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : (
                <p className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                  Recent supporter transactions are private for this creator.
                </p>
              )}
            </CardContent>
          </Card>

          {/* Supporter Membership Status & Manual Cancellation */}
          {(activeTiers.length > 0 || displayedSupporterMemberships.length > 0) && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Your Membership Status</CardTitle>
                <CardDescription>
                  Manual monthly renewal only — cancel or renew anytime with your wallet.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                {!isDemo && !activeSupporterWallet ? (
                  <p className="rounded-lg border border-dashed border-border p-3 text-muted-foreground">
                    Connect your Solana wallet above to check your membership status with @
                    {state.profile.username}.
                  </p>
                ) : membershipLoading ? (
                  <p className="text-muted-foreground">Checking wallet membership status...</p>
                ) : displayedSupporterMemberships.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-border p-3 text-muted-foreground">
                    No active or past memberships found for this wallet.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {displayedSupporterMemberships.map((m) => (
                      <div
                        key={m.id}
                        className="space-y-2 rounded-lg border border-border bg-background p-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="font-semibold text-foreground">{m.tierName}</p>
                            <p className="tabular-nums text-muted-foreground">
                              Suggested renewal:{" "}
                              {new Date(m.suggestedRenewalAt).toLocaleDateString("en-US")}
                            </p>
                          </div>
                          <div className="text-right">
                            <UsdcAmount
                              baseUnits={BigInt(m.monthlyAmountBaseUnits)}
                              className="font-semibold"
                            />
                            <div className="mt-1">
                              <Badge
                                variant={
                                  m.status === "active"
                                    ? "success"
                                    : m.status === "due_for_renewal"
                                      ? "warning"
                                      : "secondary"
                                }
                              >
                                {m.status === "active"
                                  ? "Active"
                                  : m.status === "due_for_renewal"
                                    ? "Renewal suggested"
                                    : "Cancelled"}
                              </Badge>
                            </div>
                          </div>
                        </div>

                        {m.status !== "cancelled" ? (
                          confirmCancelId === m.id ? (
                            <div className="space-y-2 rounded-lg border border-rose-200 bg-rose-50/70 p-2.5 dark:border-rose-900/50 dark:bg-rose-950/40">
                              <p className="font-medium text-foreground">
                                Confirm cancelling &ldquo;{m.tierName}&rdquo;?
                              </p>
                              <p className="text-[11px] text-muted-foreground">
                                {!isDemo
                                  ? "Your wallet will sign a free cancellation message (no transaction or gas fee)."
                                  : "Demo preview cancellation updates your local state immediately."}
                              </p>
                              <div className="flex flex-wrap gap-2">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="destructive"
                                  disabled={cancellingId === m.id}
                                  onClick={() => void handleConfirmCancelMembership(m)}
                                >
                                  {cancellingId === m.id ? "Cancelling..." : "Confirm Cancel"}
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  disabled={cancellingId === m.id}
                                  onClick={() => setConfirmCancelId(null)}
                                >
                                  Keep Membership
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex flex-wrap gap-2 pt-1">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setMode("membership");
                                  if (m.membershipPlanId) setSelectedTierId(m.membershipPlanId);
                                }}
                              >
                                Renew Manually
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => setConfirmCancelId(m.id)}
                              >
                                Cancel Membership
                              </Button>
                            </div>
                          )
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}

                {membershipError ? (
                  <p role="alert" className="text-rose-600 dark:text-rose-400">
                    {membershipError}
                  </p>
                ) : null}
                {cancelSuccessMsg ? (
                  <p role="status" className="text-emerald-700 dark:text-emerald-300">
                    {cancelSuccessMsg}
                  </p>
                ) : null}
              </CardContent>
            </Card>
          )}

          {/* Confidential Abuse Reporting */}
          <Card>
            <CardContent className="space-y-3 p-4 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Notice impersonation or abuse?</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setReportOpen((prev) => !prev);
                    setReportFeedback(null);
                  }}
                >
                  <Flag aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>{reportOpen ? "Close Report" : "Report Page"}</span>
                </Button>
              </div>

              {reportOpen ? (
                <form onSubmit={handleSubmitAbuseReport} noValidate className="space-y-3 border-t border-border pt-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="abuse-reason">Reason</Label>
                    <select
                      id="abuse-reason"
                      value={reportReason}
                      onChange={(e) => setReportReason(e.target.value)}
                      className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <option value="Impersonation or fake creator">
                        Impersonation or fake creator
                      </option>
                      <option value="Scam or misleading payment links">
                        Scam or misleading payment links
                      </option>
                      <option value="Spam or abusive content">Spam or abusive content</option>
                      <option value="Trademark or copyright violation">
                        Trademark or copyright violation
                      </option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="abuse-note">Additional details (optional)</Label>
                    <Textarea
                      id="abuse-note"
                      placeholder="Provide context without sharing any private personal data..."
                      value={reportNote}
                      onChange={(e) => setReportNote(e.target.value)}
                      maxLength={280}
                      rows={2}
                    />
                  </div>

                  {reportFeedback ? (
                    <p
                      role={reportFeedback.type === "error" ? "alert" : "status"}
                      className={
                        reportFeedback.type === "error"
                          ? "text-rose-600 dark:text-rose-400"
                          : "text-emerald-700 dark:text-emerald-300"
                      }
                    >
                      {reportFeedback.message}
                    </p>
                  ) : null}

                  <Button type="submit" size="sm" variant="outline" disabled={reportSubmitting}>
                    {reportSubmitting ? "Submitting..." : "Submit Confidential Report"}
                  </Button>
                </form>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
