"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Globe, Lock, ShieldCheck, Upload } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StatCardSkeleton } from "@/components/shared/loading-skeletons";
import { useDemoStore } from "@/lib/demo/demo-store";
import { getPublicEnv } from "@/lib/config/env";
import { WalletConnector } from "@/components/wallet/wallet-connector";
import { profileUpdateSchema } from "@/lib/validation/schemas";
import { shortenAddress } from "@/lib/money/usdc";

const MAX_IMAGE_BYTES = 1_024_000;

interface ProfileFormState {
  displayName: string;
  username: string;
  bio: string;
  category: string;
  avatarUrl: string;
  coverUrl: string;
  websiteUrl: string;
  xUrl: string;
  youtubeUrl: string;
  instagramUrl: string;
  walletId: string | null;
  walletAddress: string;
  isPublic: boolean;
}

const EMPTY_PROD_PROFILE: ProfileFormState = {
  displayName: "",
  username: "",
  bio: "",
  category: "Creator",
  avatarUrl: "",
  coverUrl: "",
  websiteUrl: "",
  xUrl: "",
  youtubeUrl: "",
  instagramUrl: "",
  walletId: null,
  walletAddress: "",
  isPublic: false,
};

export function ProfileBuilder() {
  const { state, hydrated, revision, updateProfile, unlinkDemoWallet } = useDemoStore();
  const isProd = getPublicEnv().NEXT_PUBLIC_APP_MODE === "production";
  const [prodLoading, setProdLoading] = React.useState(isProd);
  const [prodProfile, setProdProfile] = React.useState<ProfileFormState>(EMPTY_PROD_PROFILE);
  const [savedProdUsername, setSavedProdUsername] = React.useState("");
  const [prodLoadError, setProdLoadError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!isProd) return;
    let active = true;
    fetch("/api/dashboard/profile")
      .then((res) => res.json())
      .then((json) => {
        if (!active) return;
        const row = json.data?.profile;
        const walletId = (json.data?.walletId as string | null) ?? null;
        const walletAddress = (json.data?.walletAddress as string | null) ?? "";
        if (row) {
          setProdProfile({
            displayName: row.display_name ?? "",
            username: row.username ?? "",
            bio: row.bio ?? "",
            category: row.category ?? "Creator",
            avatarUrl: row.avatar_url ?? "",
            coverUrl: row.cover_url ?? "",
            websiteUrl: row.website_url ?? "",
            xUrl: row.x_url ?? "",
            youtubeUrl: row.youtube_url ?? "",
            instagramUrl: row.instagram_url ?? "",
            walletId,
            walletAddress,
            isPublic: row.is_public ?? false,
          });
          setSavedProdUsername(row.username ?? "");
        } else {
          setProdProfile({ ...EMPTY_PROD_PROFILE, walletId, walletAddress });
          setSavedProdUsername("");
        }
        setProdLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setProdLoadError("Could not load your profile right now.");
        setProdLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isProd]);

  if (isProd && prodLoading) {
    return (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <StatCardSkeleton />
        </div>
        <div className="min-w-0">
          <StatCardSkeleton />
        </div>
      </div>
    );
  }

  return (
    <ProfileBuilderInner
      key={`${hydrated}-${revision}-${isProd ? `prod-${savedProdUsername}` : "demo"}`}
      initialProfile={
        isProd ? prodProfile : { ...state.profile, walletId: state.profile.walletAddress ? "demo-wallet-1" : null }
      }
      demoMeta={{
        walletState: state.profile.walletState,
        networkLabel: state.profile.networkLabel,
      }}
      savedUsername={isProd ? savedProdUsername : state.profile.username}
      initialLoadError={prodLoadError}
      isProd={isProd}
      onProdSaved={(saved) => setSavedProdUsername(saved)}
      updateProfile={updateProfile}
      unlinkDemoWallet={unlinkDemoWallet}
    />
  );
}

function ProfileBuilderInner({
  initialProfile,
  demoMeta,
  savedUsername,
  initialLoadError,
  isProd,
  onProdSaved,
  updateProfile,
  unlinkDemoWallet,
}: {
  initialProfile: ProfileFormState;
  demoMeta: { walletState: ReturnType<typeof useDemoStore>["state"]["profile"]["walletState"]; networkLabel: string };
  savedUsername: string;
  initialLoadError: string | null;
  isProd: boolean;
  onProdSaved: (username: string) => void;
  updateProfile: ReturnType<typeof useDemoStore>["updateProfile"];
  unlinkDemoWallet: ReturnType<typeof useDemoStore>["unlinkDemoWallet"];
}) {
  const [form, setForm] = React.useState<ProfileFormState>(initialProfile);
  const [saving, setSaving] = React.useState(false);
  const [unlinkingWallet, setUnlinkingWallet] = React.useState(false);
  const [confirmUnlink, setConfirmUnlink] = React.useState(false);
  const [error, setError] = React.useState<string | null>(initialLoadError);
  const [savedMessage, setSavedMessage] = React.useState<string | null>(null);
  const permanentHandle = savedUsername || form.username;

  async function handleUnlinkWallet() {
    setError(null);
    setSavedMessage(null);

    if (!isProd) {
      unlinkDemoWallet();
      setForm((p) => ({ ...p, walletId: null, walletAddress: "" }));
      setConfirmUnlink(false);
      setSavedMessage("Demo preview wallet unlinked. Link or enter another address to accept tips.");
      return;
    }

    if (!form.walletId) {
      setError("Verified wallet record ID is unavailable. Reload the page and try again.");
      return;
    }

    setUnlinkingWallet(true);
    try {
      const res = await fetch(`/api/wallets/${form.walletId}`, { method: "DELETE" });
      const json = (await res.json()) as { ok: boolean; error?: { message: string } };
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? "Could not unlink wallet right now.");
        return;
      }
      setForm((p) => ({ ...p, walletId: null, walletAddress: "" }));
      setConfirmUnlink(false);
      setSavedMessage("Payout wallet unlinked. Verify a new Solana wallet before accepting payments.");
    } catch {
      setError("Network error while unlinking your payout wallet.");
    } finally {
      setUnlinkingWallet(false);
    }
  }

  function handleAvatarUpload(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setError("Please upload a PNG, JPEG, or WebP image.");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError("Image file must be 1 MB or smaller.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setForm((prev) => ({ ...prev, avatarUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSavedMessage(null);

    const parsed = profileUpdateSchema.safeParse({
      displayName: form.displayName,
      bio: form.bio,
      category: form.category || "Creator",
      avatarUrl: form.avatarUrl,
      coverUrl: form.coverUrl,
      websiteUrl: form.websiteUrl,
      instagramUrl: form.instagramUrl,
      youtubeUrl: form.youtubeUrl,
      xUrl: form.xUrl,
      walletAddress: form.walletAddress,
      isPublic: form.isPublic,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Review your profile fields.");
      return;
    }

    if (isProd) {
      setSaving(true);
      try {
        const res = await fetch("/api/dashboard/profile", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(parsed.data),
        });
        const json = (await res.json()) as {
          ok: boolean;
          data?: { profile?: { username?: string } };
          error?: { message: string };
        };
        if (!res.ok || !json.ok) {
          setError(json.error?.message ?? "Could not save profile.");
          return;
        }
        const activeHandle = json.data?.profile?.username ?? permanentHandle;
        onProdSaved(activeHandle);
        setSavedMessage(`Profile saved for /@${activeHandle}.`);
      } catch {
        setError("Network error while saving profile.");
      } finally {
        setSaving(false);
      }
      return;
    }

    updateProfile({
      ...demoMeta,
      displayName: parsed.data.displayName,
      username: permanentHandle,
      bio: parsed.data.bio,
      category: parsed.data.category,
      avatarUrl: parsed.data.avatarUrl,
      coverUrl: parsed.data.coverUrl,
      websiteUrl: parsed.data.websiteUrl,
      instagramUrl: parsed.data.instagramUrl,
      youtubeUrl: parsed.data.youtubeUrl,
      xUrl: parsed.data.xUrl,
      walletAddress: parsed.data.walletAddress,
      isPublic: parsed.data.isPublic,
    });
    setSavedMessage(
      `Saved demo profile for @${permanentHandle}. Changes are visible on /@${permanentHandle}.`
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Creator Profile</CardTitle>
          <CardDescription>
            Set up only what supporters need to pay you: your name, page link, short bio, and
            verified Solana wallet.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="profile-display-name">Display name</Label>
                <Input
                  id="profile-display-name"
                  placeholder="Your name or studio"
                  value={form.displayName}
                  onChange={(e) => setForm((p) => ({ ...p, displayName: e.target.value }))}
                  maxLength={80}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="profile-permanent-handle">Permanent Creator Handle</Label>
                <div
                  id="profile-permanent-handle"
                  className="flex h-11 items-center justify-between gap-2 rounded-lg border border-border bg-secondary/40 px-3 text-sm"
                >
                  <span className="truncate font-medium text-foreground">
                    {permanentHandle ? `@${permanentHandle}` : "Assigned at signup"}
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-muted-foreground">
                    <Lock aria-hidden="true" className="h-3 w-3" />
                    Locked
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Permanent URL:{" "}
                  <span className="font-medium text-primary">
                    creatorpay.app/@{permanentHandle || "handle"}
                  </span>{" "}
                  &middot; Cannot be changed.
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="profile-bio">Short bio</Label>
                <span className="text-xs tabular-nums text-muted-foreground">
                  {form.bio.length}/500
                </span>
              </div>
              <Textarea
                id="profile-bio"
                value={form.bio}
                onChange={(e) => setForm((p) => ({ ...p, bio: e.target.value }))}
                maxLength={500}
                rows={3}
                placeholder="Tell supporters briefly what you make or share..."
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="profile-avatar-upload">Profile picture (optional, PNG/JPEG/WebP)</Label>
              <div className="flex flex-wrap items-center gap-3">
                <label
                  htmlFor="profile-avatar-upload"
                  className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border border-border bg-secondary/40 px-4 py-2 text-xs font-medium text-foreground transition-colors hover:bg-secondary"
                >
                  <Upload aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>{form.avatarUrl ? "Change Picture" : "Upload Picture"}</span>
                </label>
                {form.avatarUrl ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setForm((p) => ({ ...p, avatarUrl: "" }))}
                  >
                    Remove
                  </Button>
                ) : null}
              </div>
              <input
                id="profile-avatar-upload"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleAvatarUpload}
                className="sr-only"
              />
            </div>

            <div className="space-y-2">
              <Label>Connected Solana wallet</Label>
              {form.walletAddress ? (
                <div className="flex flex-col gap-2 rounded-lg border border-border bg-secondary/30 p-3 text-xs sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-0.5">
                    <p className="font-medium text-foreground">
                      {isProd ? "Verified payout wallet" : "Preview payout wallet"}
                    </p>
                    <p className="font-mono text-muted-foreground">
                      {shortenAddress(form.walletAddress, 6)}
                    </p>
                  </div>
                  {confirmUnlink ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        disabled={unlinkingWallet}
                        onClick={() => void handleUnlinkWallet()}
                      >
                        {unlinkingWallet ? "Unlinking..." : "Confirm Unlink"}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={unlinkingWallet}
                        onClick={() => setConfirmUnlink(false)}
                      >
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setConfirmUnlink(true)}
                    >
                      Unlink Wallet
                    </Button>
                  )}
                </div>
              ) : null}
              <WalletConnector
                showVerifyOwnership
                mode={isProd ? "production" : "demo"}
                onVerifiedWallet={(addr, verifiedWalletId) => {
                  setForm((p) => ({
                    ...p,
                    walletAddress: addr,
                    walletId: verifiedWalletId ?? p.walletId,
                  }));
                  setConfirmUnlink(false);
                  setSavedMessage(`Verified and linked wallet ${shortenAddress(addr, 6)}.`);
                }}
              />
              {!isProd ? (
                <div className="pt-1">
                  <Label htmlFor="profile-wallet" className="text-xs text-muted-foreground">
                    Preview payout address
                  </Label>
                  <Input
                    id="profile-wallet"
                    className="mt-1 font-mono text-xs"
                    value={form.walletAddress}
                    onChange={(e) => setForm((p) => ({ ...p, walletAddress: e.target.value }))}
                  />
                </div>
              ) : null}
            </div>

            <details className="rounded-lg border border-border bg-background p-3.5">
              <summary className="cursor-pointer text-sm font-medium text-foreground">
                Optional website &amp; social links
              </summary>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="profile-website">Website URL</Label>
                  <Input
                    id="profile-website"
                    type="url"
                    placeholder="https://yoursite.com"
                    value={form.websiteUrl}
                    onChange={(e) => setForm((p) => ({ ...p, websiteUrl: e.target.value }))}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="profile-x">X URL</Label>
                  <Input
                    id="profile-x"
                    type="url"
                    placeholder="https://x.com/handle"
                    value={form.xUrl}
                    onChange={(e) => setForm((p) => ({ ...p, xUrl: e.target.value }))}
                  />
                </div>

                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="profile-youtube">YouTube URL</Label>
                  <Input
                    id="profile-youtube"
                    type="url"
                    placeholder="https://youtube.com/@channel"
                    value={form.youtubeUrl}
                    onChange={(e) => setForm((p) => ({ ...p, youtubeUrl: e.target.value }))}
                  />
                </div>
              </div>
            </details>

            <div className="flex items-center justify-between rounded-lg border border-border bg-secondary/30 p-3.5">
              <div>
                <Label htmlFor="profile-is-public" className="text-sm font-medium">
                  Publish public payment page
                </Label>
                <p className="text-xs text-muted-foreground">
                  Controls whether supporters can open /creator/{form.username || "your-handle"}.
                </p>
              </div>
              <input
                id="profile-is-public"
                type="checkbox"
                checked={form.isPublic}
                onChange={(e) => setForm((p) => ({ ...p, isPublic: e.target.checked }))}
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

            {savedMessage ? (
              <div
                role="status"
                className="flex items-start gap-2 rounded-lg border border-primary/30 bg-accent/60 p-3 text-xs text-accent-foreground"
              >
                <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{savedMessage}</span>
              </div>
            ) : null}

            <Button type="submit" size="lg" disabled={saving}>
              {saving ? "Saving profile..." : "Save Profile"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Public Page Preview */}
      <div className="min-w-0 space-y-4">
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-border bg-secondary/40 px-4 py-2.5 text-xs">
            <span className="font-medium text-foreground">Page Preview</span>
            <Badge variant={form.isPublic ? "success" : "secondary"}>
              {form.isPublic ? "Public" : "Hidden"}
            </Badge>
          </div>

          <CardHeader className="space-y-3 pt-5">
            <div className="flex items-center justify-between gap-3">
              {form.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={form.avatarUrl}
                  alt={form.displayName || "Creator avatar"}
                  className="h-14 w-14 rounded-full border border-border object-cover"
                />
              ) : (
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary text-base font-semibold text-primary-foreground">
                  {(form.displayName || "CP").slice(0, 2).toUpperCase()}
                </div>
              )}

              {form.walletAddress ? (
                <Badge variant="success">
                  <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" />
                  Wallet Linked
                </Badge>
              ) : (
                <Badge variant="secondary">Wallet Not Linked</Badge>
              )}
            </div>

            <div>
              <CardTitle>{form.displayName || "Your Display Name"}</CardTitle>
              <CardDescription>@{permanentHandle || "your-handle"}</CardDescription>
            </div>

            <p className="text-sm leading-relaxed text-muted-foreground">
              {form.bio || "Your short bio appears here once added."}
            </p>

            <div className="flex items-center justify-between rounded-lg border border-border bg-secondary/40 px-3 py-2 text-xs">
              <span className="text-muted-foreground">Payout wallet</span>
              <span className="font-mono text-foreground">
                {form.walletAddress ? shortenAddress(form.walletAddress, 6) : "Not connected"}
              </span>
            </div>

            {form.websiteUrl || form.xUrl || form.youtubeUrl ? (
              <div className="flex flex-wrap gap-2 pt-1 text-xs text-muted-foreground">
                {form.websiteUrl ? (
                  <span className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1">
                    <Globe aria-hidden="true" className="h-3 w-3" />
                    Website
                  </span>
                ) : null}
                {form.xUrl ? <span className="rounded-md border border-border px-2 py-1">X</span> : null}
                {form.youtubeUrl ? (
                  <span className="rounded-md border border-border px-2 py-1">YouTube</span>
                ) : null}
              </div>
            ) : null}
          </CardHeader>
        </Card>
      </div>
    </div>
  );
}
