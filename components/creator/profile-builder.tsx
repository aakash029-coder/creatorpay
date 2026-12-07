"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Globe, ShieldCheck, Upload } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useDemoStore } from "@/lib/demo/demo-store";
import { getPublicEnv } from "@/lib/config/env";
import { WalletConnector } from "@/components/wallet/wallet-connector";
import {
  CREATOR_CATEGORIES,
  DEMO_TAKEN_USERNAMES,
  profileUpdateSchema,
  usernameSchema,
} from "@/lib/validation/schemas";
import { shortenAddress } from "@/lib/money/usdc";

const MAX_IMAGE_BYTES = 1_024_000; // 1 MB local demo upload guard

export function ProfileBuilder() {
  const { state, hydrated, revision, updateProfile } = useDemoStore();
  const isProd = getPublicEnv().NEXT_PUBLIC_APP_MODE === "production";

  return (
    <ProfileBuilderInner
      key={`${hydrated}-${revision}-${isProd ? "prod" : "demo"}`}
      initialProfile={state.profile}
      savedUsername={state.profile.username}
      isProd={isProd}
      updateProfile={updateProfile}
    />
  );
}

function ProfileBuilderInner({
  initialProfile,
  savedUsername,
  isProd,
  updateProfile,
}: {
  initialProfile: ReturnType<typeof useDemoStore>["state"]["profile"];
  savedUsername: string;
  isProd: boolean;
  updateProfile: ReturnType<typeof useDemoStore>["updateProfile"];
}) {
  const [form, setForm] = React.useState(initialProfile);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [savedMessage, setSavedMessage] = React.useState<string | null>(null);

  const usernameStatus = React.useMemo(() => {
    const parsed = usernameSchema.safeParse(form.username);
    if (!parsed.success) {
      return {
        available: false,
        message: parsed.error.issues[0]?.message ?? "Invalid username.",
      };
    }
    if (DEMO_TAKEN_USERNAMES.has(parsed.data) && parsed.data !== savedUsername) {
      return {
        available: false,
        message: `@${parsed.data} is already taken in demo directory.`,
      };
    }
    return {
      available: true,
      message: `@${parsed.data} is available.`,
    };
  }, [form.username, savedUsername]);

  function handleImageUpload(
    field: "avatarUrl" | "coverUrl",
    e: React.ChangeEvent<HTMLInputElement>
  ) {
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
        setForm((prev) => ({ ...prev, [field]: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSavedMessage(null);

    if (!isProd && !usernameStatus.available) {
      setError(usernameStatus.message);
      return;
    }

    const parsed = profileUpdateSchema.safeParse({
      displayName: form.displayName,
      username: form.username,
      bio: form.bio,
      category: form.category,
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
          error?: { message: string };
        };
        if (!res.ok || !json.ok) {
          setError(json.error?.message ?? "Could not save profile.");
          return;
        }
        setSavedMessage(`Profile saved for @${parsed.data.username}.`);
      } catch {
        setError("Network error while saving profile.");
      } finally {
        setSaving(false);
      }
      return;
    }

    updateProfile({
      ...form,
      ...parsed.data,
    });
    setSavedMessage(
      `Saved demo profile for @${parsed.data.username}. Changes are immediately visible on /creator/${parsed.data.username}.`
    );
  }

  return (
    <div className="grid gap-6 xl:grid-cols-12">
      <Card className="xl:col-span-7">
        <CardHeader>
          <CardTitle>Creator Profile Builder</CardTitle>
          <CardDescription>
            Customize your public CreatorPay identity. Private account emails are never shown on
            public pages.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="profile-display-name">Display name</Label>
                <Input
                  id="profile-display-name"
                  value={form.displayName}
                  onChange={(e) => setForm((p) => ({ ...p, displayName: e.target.value }))}
                  maxLength={80}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="profile-username">Unique username</Label>
                <Input
                  id="profile-username"
                  value={form.username}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, username: e.target.value.toLowerCase() }))
                  }
                  maxLength={30}
                  required
                />
                <p
                  className={`text-xs ${
                    usernameStatus.available
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-rose-600 dark:text-rose-400"
                  }`}
                >
                  {usernameStatus.message}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="profile-category">Creator category</Label>
              <select
                id="profile-category"
                value={form.category}
                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                className="flex h-10 min-h-10 w-full rounded-lg border border-input bg-card px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {CREATOR_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="profile-bio">Short biography</Label>
                <span className="font-mono text-xs text-muted-foreground">
                  {form.bio.length}/500
                </span>
              </div>
              <Textarea
                id="profile-bio"
                value={form.bio}
                onChange={(e) => setForm((p) => ({ ...p, bio: e.target.value }))}
                maxLength={500}
                placeholder="Tell supporters what you create..."
              />
            </div>

            {/* Image Upload Interface */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="profile-avatar-upload">Profile image (PNG/JPEG/WebP)</Label>
                <label
                  htmlFor="profile-avatar-upload"
                  className="flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-secondary/40 px-3 py-2 text-xs font-medium text-foreground hover:bg-secondary"
                >
                  <Upload aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>Upload avatar</span>
                </label>
                <input
                  id="profile-avatar-upload"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => handleImageUpload("avatarUrl", e)}
                  className="sr-only"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="profile-cover-upload">Cover banner (PNG/JPEG/WebP)</Label>
                <label
                  htmlFor="profile-cover-upload"
                  className="flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-secondary/40 px-3 py-2 text-xs font-medium text-foreground hover:bg-secondary"
                >
                  <Upload aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>Upload cover</span>
                </label>
                <input
                  id="profile-cover-upload"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => handleImageUpload("coverUrl", e)}
                  className="sr-only"
                />
              </div>
            </div>

            {/* Social Links */}
            <div className="grid gap-4 sm:grid-cols-2">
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
                <Label htmlFor="profile-x">X (Twitter) URL</Label>
                <Input
                  id="profile-x"
                  type="url"
                  placeholder="https://x.com/handle"
                  value={form.xUrl}
                  onChange={(e) => setForm((p) => ({ ...p, xUrl: e.target.value }))}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="profile-youtube">YouTube URL</Label>
                <Input
                  id="profile-youtube"
                  type="url"
                  placeholder="https://youtube.com/@channel"
                  value={form.youtubeUrl}
                  onChange={(e) => setForm((p) => ({ ...p, youtubeUrl: e.target.value }))}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="profile-instagram">Instagram URL</Label>
                <Input
                  id="profile-instagram"
                  type="url"
                  placeholder="https://instagram.com/handle"
                  value={form.instagramUrl}
                  onChange={(e) => setForm((p) => ({ ...p, instagramUrl: e.target.value }))}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="profile-wallet">Public Solana wallet address</Label>
              <Input
                id="profile-wallet"
                className="font-mono text-xs"
                value={form.walletAddress}
                onChange={(e) => setForm((p) => ({ ...p, walletAddress: e.target.value }))}
                required
              />
              <WalletConnector
                showVerifyOwnership
                mode={isProd ? "production" : "demo"}
                onVerifiedWallet={(addr) => {
                  setForm((p) => ({ ...p, walletAddress: addr }));
                  setSavedMessage(`Verified and linked wallet ${shortenAddress(addr, 6)}.`);
                }}
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border border-border bg-secondary/30 p-3.5">
              <div>
                <Label htmlFor="profile-is-public" className="text-sm font-medium">
                  Public profile visibility
                </Label>
                <p className="text-xs text-muted-foreground">
                  Turn off to temporarily hide /creator/{form.username || "your-handle"}.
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
              {saving ? "Saving..." : "Save profile changes"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Live Public Profile Preview */}
      <div className="space-y-4 xl:col-span-5">
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-border bg-secondary/50 px-4 py-2.5 text-xs">
            <span className="font-medium text-foreground">Live Public Preview</span>
            <Badge variant={form.isPublic ? "success" : "secondary"}>
              {form.isPublic ? "Public" : "Hidden"}
            </Badge>
          </div>

          {form.coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={form.coverUrl}
              alt={`${form.displayName} cover banner`}
              className="h-28 w-full object-cover"
            />
          ) : (
            <div className="h-24 w-full bg-gradient-to-r from-teal-600/20 via-teal-500/10 to-slate-200/40 dark:to-slate-800/40" />
          )}

          <CardHeader className="-mt-8 space-y-3">
            <div className="flex items-end justify-between gap-3">
              {form.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={form.avatarUrl}
                  alt={form.displayName}
                  className="h-16 w-16 rounded-full border-4 border-card object-cover"
                />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-full border-4 border-card bg-primary text-lg font-bold text-primary-foreground">
                  {form.displayName.slice(0, 2).toUpperCase() || "CP"}
                </div>
              )}
              <Badge variant="success">
                <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" />
                Demo Verified
              </Badge>
            </div>

            <div>
              <CardTitle>{form.displayName || "Creator Name"}</CardTitle>
              <CardDescription>{form.category}</CardDescription>
            </div>

            <p className="text-sm leading-relaxed text-muted-foreground">
              {form.bio || "Your short biography appears here."}
            </p>

            <div className="flex items-center justify-between rounded-lg border border-border bg-secondary/40 px-3 py-2 text-xs">
              <span className="text-muted-foreground">Payout address</span>
              <span className="font-mono tabular-nums text-foreground">
                {shortenAddress(form.walletAddress, 6)}
              </span>
            </div>

            <div className="flex flex-wrap gap-2 pt-1 text-xs text-muted-foreground">
              {form.websiteUrl ? (
                <span className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1">
                  <Globe aria-hidden="true" className="h-3 w-3" />
                  Website
                </span>
              ) : null}
              {form.xUrl ? (
                <span className="rounded-md border border-border px-2 py-1">X</span>
              ) : null}
              {form.youtubeUrl ? (
                <span className="rounded-md border border-border px-2 py-1">YouTube</span>
              ) : null}
              {form.instagramUrl ? (
                <span className="rounded-md border border-border px-2 py-1">Instagram</span>
              ) : null}
            </div>
          </CardHeader>
        </Card>
      </div>
    </div>
  );
}
