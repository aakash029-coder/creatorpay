"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Plus, Trash2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StatCardSkeleton } from "@/components/shared/loading-skeletons";
import { UsdcAmount } from "@/components/shared/usdc-amount";
import { useDemoStore } from "@/lib/demo/demo-store";
import { getPublicEnv } from "@/lib/config/env";
import { formatUsdcFromBaseUnits, parseUsdcToBaseUnits } from "@/lib/money/usdc";
import { tipConfigSchema } from "@/lib/validation/schemas";

interface EditablePreset {
  id: string;
  label: string;
  amountText: string;
}

type TipConfigShape = ReturnType<typeof useDemoStore>["state"]["tipConfig"];

const DEFAULT_PROD_TIPS: TipConfigShape = {
  tipsEnabled: true,
  minAmountBaseUnits: 1_000_000n,
  maxAmountBaseUnits: 1_000_000_000n,
  defaultAmountBaseUnits: 5_000_000n,
  supportMessage: "Thank you for supporting my work with USDC on Solana.",
  showRecentTransactions: true,
  presets: [
    { id: "preset-5", label: "Coffee", amountBaseUnits: 5_000_000n },
    { id: "preset-10", label: "Support", amountBaseUnits: 10_000_000n },
    { id: "preset-25", label: "Sponsor", amountBaseUnits: 25_000_000n },
  ],
};

export function TipConfigurator() {
  const { state, hydrated, revision, updateTipConfig } = useDemoStore();
  const isProd = getPublicEnv().NEXT_PUBLIC_APP_MODE === "production";
  const [prodLoading, setProdLoading] = React.useState(isProd);
  const [prodCfg, setProdCfg] = React.useState<TipConfigShape>(DEFAULT_PROD_TIPS);
  const [prodUsername, setProdUsername] = React.useState("");
  const [prodKey, setProdKey] = React.useState("init");

  React.useEffect(() => {
    if (!isProd) return;
    let active = true;
    Promise.all([
      fetch("/api/dashboard/profile").then((r) => r.json()),
      fetch("/api/dashboard/payment-page").then((r) => r.json()),
    ])
      .then(([profileJson, pageJson]) => {
        if (!active) return;
        setProdUsername(profileJson.data?.profile?.username ?? "");
        const page = pageJson.data?.paymentPage;
        const rawPresets = (pageJson.data?.presets ?? []) as Array<{
          id: string;
          label: string | null;
          amount_base_units: string | number;
        }>;
        if (page) {
          setProdCfg({
            tipsEnabled: Boolean(page.tips_enabled),
            minAmountBaseUnits: BigInt(page.min_amount_base_units),
            maxAmountBaseUnits: BigInt(page.max_amount_base_units),
            defaultAmountBaseUnits: BigInt(page.default_amount_base_units),
            supportMessage: page.support_message ?? "",
            showRecentTransactions: Boolean(page.show_recent_transactions),
            presets:
              rawPresets.length > 0
                ? rawPresets.map((p) => ({
                    id: p.id,
                    label: p.label ?? "Tip",
                    amountBaseUnits: BigInt(p.amount_base_units),
                  }))
                : DEFAULT_PROD_TIPS.presets,
          });
          setProdKey("loaded");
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

  if (isProd && prodLoading) {
    return <StatCardSkeleton />;
  }

  return (
    <TipConfiguratorInner
      key={`${hydrated}-${revision}-${isProd ? `prod-${prodKey}` : "demo"}`}
      cfg={isProd ? prodCfg : state.tipConfig}
      username={isProd ? prodUsername || "your-handle" : state.profile.username}
      isProd={isProd}
      updateTipConfig={updateTipConfig}
    />
  );
}

function TipConfiguratorInner({
  cfg,
  username,
  isProd,
  updateTipConfig,
}: {
  cfg: TipConfigShape;
  username: string;
  isProd: boolean;
  updateTipConfig: ReturnType<typeof useDemoStore>["updateTipConfig"];
}) {
  const [tipsEnabled, setTipsEnabled] = React.useState(cfg.tipsEnabled);
  const [minText, setMinText] = React.useState(
    formatUsdcFromBaseUnits(cfg.minAmountBaseUnits, { minimumFractionDigits: 0 })
  );
  const [maxText, setMaxText] = React.useState(
    formatUsdcFromBaseUnits(cfg.maxAmountBaseUnits, { minimumFractionDigits: 0 })
  );
  const [defaultText, setDefaultText] = React.useState(
    formatUsdcFromBaseUnits(cfg.defaultAmountBaseUnits, { minimumFractionDigits: 0 })
  );
  const [supportMessage, setSupportMessage] = React.useState(cfg.supportMessage);
  const [showRecentTransactions, setShowRecentTransactions] = React.useState(
    cfg.showRecentTransactions
  );
  const [presets, setPresets] = React.useState<EditablePreset[]>(() =>
    cfg.presets.map((p) => ({
      id: p.id,
      label: p.label,
      amountText: formatUsdcFromBaseUnits(p.amountBaseUnits, { minimumFractionDigits: 0 }),
    }))
  );
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [savedNotice, setSavedNotice] = React.useState<string | null>(null);

  function addPreset() {
    if (presets.length >= 6) return;
    setPresets((prev) => [
      ...prev,
      { id: `tip-${Date.now()}`, label: "Supporter", amountText: "15" },
    ]);
  }

  function removePreset(id: string) {
    if (presets.length <= 1) return;
    setPresets((prev) => prev.filter((p) => p.id !== id));
  }

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSavedNotice(null);

    try {
      const minAmountBaseUnits = parseUsdcToBaseUnits(minText.replace(/,/g, ""));
      const maxAmountBaseUnits = parseUsdcToBaseUnits(maxText.replace(/,/g, ""));
      const defaultAmountBaseUnits = parseUsdcToBaseUnits(defaultText.replace(/,/g, ""));

      const parsedPresets = presets.map((p) => ({
        id: p.id,
        label: p.label.trim(),
        amountBaseUnits: parseUsdcToBaseUnits(p.amountText.replace(/,/g, "")),
      }));

      const validated = tipConfigSchema.safeParse({
        tipsEnabled,
        minAmountBaseUnits,
        maxAmountBaseUnits,
        defaultAmountBaseUnits,
        supportMessage,
        showRecentTransactions,
        presets: parsedPresets,
      });

      if (!validated.success) {
        setError(validated.error.issues[0]?.message ?? "Check your tip configuration.");
        return;
      }

      if (isProd) {
        setSaving(true);
        try {
          const res = await fetch("/api/dashboard/payment-page", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ...validated.data,
              minAmountBaseUnits: validated.data.minAmountBaseUnits.toString(),
              maxAmountBaseUnits: validated.data.maxAmountBaseUnits.toString(),
              defaultAmountBaseUnits: validated.data.defaultAmountBaseUnits.toString(),
              presets: validated.data.presets.map((p) => ({
                ...p,
                amountBaseUnits: p.amountBaseUnits.toString(),
              })),
            }),
          });
          const json = (await res.json()) as { ok: boolean; error?: { message: string } };
          if (!res.ok || !json.ok) {
            setError(json.error?.message ?? "Could not save tip settings.");
            return;
          }
          setSavedNotice("Tip settings saved.");
        } finally {
          setSaving(false);
        }
        return;
      }

      updateTipConfig(validated.data);
      setSavedNotice("Tip settings saved to your creator page.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Enter valid positive USDC amounts.");
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>USDC Tip Configuration</CardTitle>
          <CardDescription>
            Set minimum and maximum limits, preset amounts, and the welcome message on your
            payment page.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSave} noValidate className="space-y-5">
            <div className="flex items-center justify-between rounded-lg border border-border bg-secondary/30 p-3.5">
              <div>
                <Label htmlFor="tips-enabled">Enable one-time USDC tips</Label>
                <p className="text-xs text-muted-foreground">
                  Allow supporters to send custom or preset tips on /creator/{username}.
                </p>
              </div>
              <input
                id="tips-enabled"
                type="checkbox"
                checked={tipsEnabled}
                onChange={(e) => setTipsEnabled(e.target.checked)}
                className="h-5 w-5 accent-teal-600"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="tip-min">Minimum (USDC)</Label>
                <Input
                  id="tip-min"
                  inputMode="decimal"
                  className="tabular-nums"
                  value={minText}
                  onChange={(e) => setMinText(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="tip-default">Default (USDC)</Label>
                <Input
                  id="tip-default"
                  inputMode="decimal"
                  className="tabular-nums"
                  value={defaultText}
                  onChange={(e) => setDefaultText(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="tip-max">Maximum (USDC)</Label>
                <Input
                  id="tip-max"
                  inputMode="decimal"
                  className="tabular-nums"
                  value={maxText}
                  onChange={(e) => setMaxText(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label>Preset tip buttons (up to 6)</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addPreset}
                  disabled={presets.length >= 6}
                >
                  <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>Add preset</span>
                </Button>
              </div>

              <div className="space-y-2.5">
                {presets.map((preset, index) => (
                  <div key={preset.id} className="grid grid-cols-12 items-center gap-2">
                    <div className="col-span-6">
                      <Input
                        aria-label={`Preset ${index + 1} label`}
                        placeholder="Label (e.g. Coffee)"
                        value={preset.label}
                        onChange={(e) =>
                          setPresets((prev) =>
                            prev.map((item) =>
                              item.id === preset.id ? { ...item, label: e.target.value } : item
                            )
                          )
                        }
                        maxLength={30}
                      />
                    </div>
                    <div className="col-span-4">
                      <Input
                        aria-label={`Preset ${index + 1} USDC amount`}
                        inputMode="decimal"
                        className="tabular-nums"
                        placeholder="5"
                        value={preset.amountText}
                        onChange={(e) =>
                          setPresets((prev) =>
                            prev.map((item) =>
                              item.id === preset.id
                                ? { ...item, amountText: e.target.value }
                                : item
                            )
                          )
                        }
                      />
                    </div>
                    <div className="col-span-2 flex justify-end">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Remove preset ${preset.label || index + 1}`}
                        onClick={() => removePreset(preset.id)}
                        disabled={presets.length <= 1}
                      >
                        <Trash2 aria-hidden="true" className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="tip-support-message">Support message</Label>
                <span className="text-xs tabular-nums text-muted-foreground">
                  {supportMessage.length}/280
                </span>
              </div>
              <Textarea
                id="tip-support-message"
                value={supportMessage}
                onChange={(e) => setSupportMessage(e.target.value)}
                maxLength={280}
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border border-border bg-secondary/30 p-3.5">
              <div>
                <Label htmlFor="tip-show-history">Show recent verified payments</Label>
                <p className="text-xs text-muted-foreground">
                  Displays shortened supporter wallet addresses and confirmed USDC amounts.
                </p>
              </div>
              <input
                id="tip-show-history"
                type="checkbox"
                checked={showRecentTransactions}
                onChange={(e) => setShowRecentTransactions(e.target.checked)}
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

            {savedNotice ? (
              <div
                role="status"
                className="flex items-start gap-2 rounded-lg border border-primary/30 bg-accent/60 p-3 text-xs text-accent-foreground"
              >
                <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{savedNotice}</span>
              </div>
            ) : null}

            <Button type="submit" size="lg" disabled={saving}>
              {saving ? "Saving settings..." : "Save Tip Settings"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Live Tip Preview */}
      <div className="min-w-0">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Public Tip Preview</CardTitle>
              <Badge variant={tipsEnabled ? "success" : "secondary"}>
                {tipsEnabled ? "Enabled" : "Disabled"}
              </Badge>
            </div>
            <CardDescription>
              How supporters see your tip options on /creator/{username}.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {tipsEnabled ? (
              <>
                <p className="rounded-lg border border-border bg-secondary/30 p-3 text-xs leading-relaxed text-muted-foreground">
                  {supportMessage || "No support message set."}
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {presets.map((preset) => {
                    let units: bigint | null = null;
                    try {
                      units = parseUsdcToBaseUnits(preset.amountText.replace(/,/g, ""));
                    } catch {
                      units = null;
                    }
                    return (
                      <div
                        key={preset.id}
                        className="flex flex-col items-center rounded-lg border border-border bg-background p-2.5 text-center"
                      >
                        <UsdcAmount
                          baseUnits={units}
                          showCurrency={false}
                          minimumFractionDigits={0}
                          className="text-sm font-semibold"
                        />
                        <span className="mt-0.5 truncate text-[11px] text-muted-foreground">
                          {preset.label || "Tip"}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <p className="text-xs tabular-nums text-muted-foreground">
                  Range: ${minText || "0"} – ${maxText || "0"} USDC (Default: ${defaultText || "0"}{" "}
                  USDC)
                </p>
              </>
            ) : (
              <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                One-time tips are turned off. Membership tiers remain active if configured.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
