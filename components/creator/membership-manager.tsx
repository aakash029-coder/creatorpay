"use client";

import * as React from "react";
import { AlertCircle, CalendarClock, CheckCircle2, ShieldCheck, Upload } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { UsdcAmount } from "@/components/shared/usdc-amount";
import { StatCardSkeleton } from "@/components/shared/loading-skeletons";
import { useDemoStore } from "@/lib/demo/demo-store";
import { getPublicEnv } from "@/lib/config/env";
import { parseUsdcToBaseUnits, shortenAddress } from "@/lib/money/usdc";
import { membershipTierSchema } from "@/lib/validation/schemas";

interface TierItem {
  id: string;
  name: string;
  description: string;
  monthlyAmountBaseUnits: bigint;
  benefits: string[];
  imageUrl?: string;
  isActive: boolean;
}

interface SupporterMembershipRow {
  id: string;
  tierName: string;
  supporterWallet: string;
  monthlyAmountBaseUnits: bigint;
  lastPaymentAt: string;
  suggestedRenewalAt: string;
  status: "active" | "due_for_renewal" | "cancelled";
}

export function MembershipManager() {
  const isProd = getPublicEnv().NEXT_PUBLIC_APP_MODE === "production";
  const { state, saveMembershipTier, toggleMembershipActive } = useDemoStore();
  const [prodLoading, setProdLoading] = React.useState(isProd);
  const [prodTiers, setProdTiers] = React.useState<TierItem[]>([]);
  const [prodSupporters, setProdSupporters] = React.useState<SupporterMembershipRow[]>([]);
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [amountText, setAmountText] = React.useState("10");
  const [benefitsText, setBenefitsText] = React.useState(
    "Monthly supporter update\nEarly access to releases"
  );
  const [imageUrl, setImageUrl] = React.useState("");
  const [isActive, setIsActive] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [togglingId, setTogglingId] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [savedMsg, setSavedMsg] = React.useState<string | null>(null);

  const fetchProdMemberships = React.useCallback(async (): Promise<{
    tiers: TierItem[];
    supporters: SupporterMembershipRow[];
  }> => {
    const res = await fetch("/api/dashboard/memberships");
    const json = (await res.json()) as {
      ok: boolean;
      data?: {
        plans?: Array<{
          id: string;
          name: string;
          description: string;
          monthly_amount_base_units: string | number;
          benefits: string[];
          image_url: string | null;
          is_active: boolean;
        }>;
        supporterMemberships?: Array<{
          id: string;
          tierName: string;
          supporterWallet: string;
          monthlyAmountBaseUnits: string | number;
          lastPaymentAt: string;
          suggestedRenewalAt: string;
          status: "active" | "due_for_renewal" | "cancelled";
        }>;
      };
    };
    return {
      tiers: (json.data?.plans ?? []).map((p) => ({
        id: p.id,
        name: p.name,
        description: p.description,
        monthlyAmountBaseUnits: BigInt(p.monthly_amount_base_units),
        benefits: Array.isArray(p.benefits) ? p.benefits : [],
        imageUrl: p.image_url ?? "",
        isActive: p.is_active,
      })),
      supporters: (json.data?.supporterMemberships ?? []).map((s) => ({
        id: s.id,
        tierName: s.tierName,
        supporterWallet: s.supporterWallet,
        monthlyAmountBaseUnits: BigInt(s.monthlyAmountBaseUnits),
        lastPaymentAt: s.lastPaymentAt,
        suggestedRenewalAt: s.suggestedRenewalAt,
        status: s.status,
      })),
    };
  }, []);

  React.useEffect(() => {
    if (!isProd) return;
    let active = true;
    fetchProdMemberships()
      .then(({ tiers, supporters }) => {
        if (active) {
          setProdTiers(tiers);
          setProdSupporters(supporters);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setProdLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isProd, fetchProdMemberships]);

  const nextSuggestedRenewal = React.useMemo(() => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + 30);
    return d.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  }, []);

  function handleTierImage(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setError("Upload a PNG, JPEG, or WebP image for the tier.");
      return;
    }
    if (file.size > 1_024_000) {
      setError("Membership image must be 1 MB or smaller.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setImageUrl(reader.result);
    };
    reader.readAsDataURL(file);
  }

  async function handleCreateTier(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSavedMsg(null);

    try {
      const monthlyAmountBaseUnits = parseUsdcToBaseUnits(amountText.replace(/,/g, ""));
      const benefits = benefitsText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);

      const parsed = membershipTierSchema.safeParse({
        name,
        description,
        monthlyAmountBaseUnits,
        benefits,
        imageUrl,
        isActive,
      });

      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message ?? "Check membership tier fields.");
        return;
      }

      if (isProd) {
        setSaving(true);
        try {
          const res = await fetch("/api/dashboard/memberships", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ...parsed.data,
              monthlyAmountBaseUnits: parsed.data.monthlyAmountBaseUnits.toString(),
            }),
          });
          const json = (await res.json()) as { ok: boolean; error?: { message: string } };
          if (!res.ok || !json.ok) {
            setError(json.error?.message ?? "Could not create membership tier.");
            return;
          }
          const updated = await fetchProdMemberships();
          setProdTiers(updated.tiers);
          setProdSupporters(updated.supporters);
          setName("");
          setDescription("");
          setImageUrl("");
          setSavedMsg(`Created membership tier "${parsed.data.name}".`);
        } finally {
          setSaving(false);
        }
        return;
      }

      saveMembershipTier({
        id: `tier-${Date.now()}`,
        ...parsed.data,
      });

      setName("");
      setDescription("");
      setImageUrl("");
      setSavedMsg(`Created membership tier "${parsed.data.name}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Enter a valid monthly USDC amount.");
    }
  }

  async function handleToggleTier(tier: TierItem) {
    if (!isProd) {
      toggleMembershipActive(tier.id);
      return;
    }
    setTogglingId(tier.id);
    try {
      const res = await fetch(`/api/dashboard/memberships/${tier.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !tier.isActive }),
      });
      if (res.ok) {
        const updated = await fetchProdMemberships();
        setProdTiers(updated.tiers);
        setProdSupporters(updated.supporters);
      }
    } finally {
      setTogglingId(null);
    }
  }

  const displayedTiers = isProd ? prodTiers : state.memberships;

  if (isProd && prodLoading) {
    return <StatCardSkeleton />;
  }

  return (
    <div className="space-y-6">
      <Card className="border-primary/25 bg-accent/40">
        <CardContent className="flex items-start gap-3 p-4 text-sm text-accent-foreground">
          <ShieldCheck aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold">Manual Monthly Renewals Only</p>
            <p className="mt-0.5 text-xs leading-relaxed">
              CreatorPay never performs automatic recurring charges. Supporters explicitly approve
              their initial payment and manually renew each month in their wallet.
            </p>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Create Membership Tier</CardTitle>
            <CardDescription>
              Offer monthly suggested USDC tiers with transparent benefits.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateTier} noValidate className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="tier-name">Tier name</Label>
                <Input
                  id="tier-name"
                  placeholder="Insider Club"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={80}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="tier-amount">Monthly suggested amount (USDC)</Label>
                <Input
                  id="tier-amount"
                  inputMode="decimal"
                  className="tabular-nums"
                  value={amountText}
                  onChange={(e) => setAmountText(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="tier-description">Description</Label>
                <Textarea
                  id="tier-description"
                  placeholder="Describe what supporters receive each month..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={280}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="tier-benefits">Benefits (one per line)</Label>
                <Textarea
                  id="tier-benefits"
                  value={benefitsText}
                  onChange={(e) => setBenefitsText(e.target.value)}
                  rows={3}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="tier-image">Membership image (optional)</Label>
                <label
                  htmlFor="tier-image"
                  className="flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-secondary/40 px-3 py-2 text-xs font-medium text-foreground hover:bg-secondary"
                >
                  <Upload aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>{imageUrl ? "Change image" : "Upload tier image"}</span>
                </label>
                <input
                  id="tier-image"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleTierImage}
                  className="sr-only"
                />
              </div>

              <div className="flex items-center justify-between rounded-lg border border-border bg-secondary/30 p-3">
                <Label htmlFor="tier-active">Active on public page</Label>
                <input
                  id="tier-active"
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-5 w-5 accent-teal-600"
                />
              </div>

              {error ? (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/60 dark:text-rose-300"
                >
                  <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              ) : null}

              {savedMsg ? (
                <div
                  role="status"
                  className="flex items-start gap-2 rounded-lg border border-primary/30 bg-accent/60 p-3 text-xs text-accent-foreground"
                >
                  <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{savedMsg}</span>
                </div>
              ) : null}

              <Button type="submit" className="w-full" size="lg" disabled={saving}>
                {saving ? "Creating tier..." : "Create Membership Tier"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Your Membership Tiers ({displayedTiers.length})</CardTitle>
              <CardDescription>
                Toggle visibility anytime. Next suggested renewal date if joined today:{" "}
                <strong className="font-medium text-foreground">{nextSuggestedRenewal}</strong>.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {displayedTiers.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                  No membership tiers created yet.
                </p>
              ) : (
                displayedTiers.map((tier) => (
                  <div
                    key={tier.id}
                    className="rounded-lg border border-border bg-background p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-semibold text-foreground">{tier.name}</h3>
                          <Badge variant={tier.isActive ? "success" : "secondary"}>
                            {tier.isActive ? "Active" : "Inactive"}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">{tier.description}</p>
                      </div>

                      <div className="text-right">
                        <UsdcAmount
                          baseUnits={tier.monthlyAmountBaseUnits}
                          className="text-base font-semibold"
                        />
                        <p className="text-[11px] text-muted-foreground">suggested / month</p>
                      </div>
                    </div>

                    <ul className="mt-3 space-y-1 text-xs text-muted-foreground">
                      {tier.benefits.map((b) => (
                        <li key={b}>&bull; {b}</li>
                      ))}
                    </ul>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs">
                      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                        <CalendarClock aria-hidden="true" className="h-3.5 w-3.5" />
                        Manual renewal every 30 days
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={togglingId === tier.id}
                        onClick={() => void handleToggleTier(tier)}
                      >
                        {tier.isActive ? "Pause Tier" : "Activate Tier"}
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>
                {isProd ? "Supporter Renewals & Status" : "Sample Renewal Schedule"}
              </CardTitle>
              <CardDescription>
                {isProd
                  ? "Tracks verified membership payments and upcoming 30-day manual renewal dates."
                  : "Local preview of how manual monthly supporter renewals are tracked."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {(isProd ? prodSupporters : state.supporterMemberships).length === 0 ? (
                <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                  No supporter memberships recorded yet. Supporters appear here once they confirm a
                  monthly tier payment on-chain.
                </p>
              ) : (
                (isProd ? prodSupporters : state.supporterMemberships).map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-2 rounded-lg border border-border bg-background p-3.5 text-xs sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="font-semibold text-foreground">
                        {item.tierName} &middot;{" "}
                        <span className="font-mono font-normal text-muted-foreground">
                          {shortenAddress(item.supporterWallet, 6)}
                        </span>
                      </p>
                      <p className="mt-0.5 tabular-nums text-muted-foreground">
                        Suggested renewal:{" "}
                        {new Date(item.suggestedRenewalAt).toLocaleDateString("en-US")}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <UsdcAmount baseUnits={item.monthlyAmountBaseUnits} className="text-xs" />
                      <Badge
                        variant={
                          item.status === "active"
                            ? "success"
                            : item.status === "due_for_renewal"
                              ? "warning"
                              : "secondary"
                        }
                      >
                        {item.status === "active"
                          ? "Active"
                          : item.status === "due_for_renewal"
                            ? "Renewal suggested"
                            : "Cancelled"}
                      </Badge>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
