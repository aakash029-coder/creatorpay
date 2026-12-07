import type { Metadata } from "next";
import Link from "next/link";
import { AlertCircle, ArrowRight, CheckCircle2, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { ensurePermanentCreatorHandle } from "@/lib/auth/handles";
import { getPublicEnv } from "@/lib/config/env";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Email Verification",
  description: "Verify your CreatorPay email address and confirm your permanent Creator Handle.",
};

interface VerifiedPageProps {
  searchParams: Promise<{ status?: string; reason?: string }>;
}

function getFailureCopy(reason?: string): { title: string; body: string } {
  switch (reason) {
    case "expired":
      return {
        title: "Verification link expired",
        body: "This verification link has expired or has already been used. If you already confirmed your email, sign in below—or sign up again to request a new link.",
      };
    case "unconfirmed":
      return {
        title: "Email not yet verified",
        body: "We could not confirm your email address yet. Open the latest verification email in your inbox and try again.",
      };
    case "unavailable":
      return {
        title: "Verification service unavailable",
        body: "We could not complete verification right now due to a temporary connection issue. Please try clicking your link again or signing in.",
      };
    default:
      return {
        title: "Verification link invalid",
        body: "This link is missing valid verification details or your session expired. If your account is already verified, continue to sign in.",
      };
  }
}

export default async function AuthVerifiedPage({ searchParams }: VerifiedPageProps) {
  const params = await searchParams;
  const env = getPublicEnv();
  const isDemo = env.NEXT_PUBLIC_APP_MODE === "demo";

  if (params.status === "error") {
    const failure = getFailureCopy(params.reason);
    return (
      <div className="mx-auto flex min-h-[70vh] w-full max-w-6xl items-center justify-center px-[clamp(1rem,3vw,1.5rem)] py-12">
        <Card className="glass-surface w-full max-w-md border-rose-500/30">
          <CardHeader className="space-y-2 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-500/15 text-rose-400">
              <AlertCircle aria-hidden="true" className="h-6 w-6" />
            </div>
            <CardTitle className="text-2xl">{failure.title}</CardTitle>
            <CardDescription className="text-sm leading-relaxed">{failure.body}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Link
              href="/login"
              className="inline-flex h-11 min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span>Continue to Login</span>
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
            <Link
              href="/signup"
              className="inline-flex h-10 min-h-10 w-full items-center justify-center rounded-lg border border-border bg-background/60 px-4 text-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Back to Sign Up
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  let verifiedHandle: string | null = null;
  let isVerified = false;

  if (isDemo) {
    verifiedHandle = "maya-illustrates";
    isVerified = true;
  } else {
    const user = await getAuthenticatedUser();
    if (user?.emailConfirmedAt) {
      isVerified = true;
      const supabase = await createSupabaseServerClient();
      const { data: profile } = await supabase
        .from("creator_profiles")
        .select("username")
        .eq("user_id", user.id)
        .maybeSingle();

      if (profile?.username) {
        verifiedHandle = String(profile.username).toLowerCase();
      } else {
        const admin = createSupabaseAdminClient();
        verifiedHandle = await ensurePermanentCreatorHandle(
          admin,
          user.id,
          user.email.split("@")[0] ?? "Creator"
        ).catch(() => null);
      }
    }
  }

  if (!isVerified) {
    const failure = getFailureCopy("invalid");
    return (
      <div className="mx-auto flex min-h-[70vh] w-full max-w-6xl items-center justify-center px-[clamp(1rem,3vw,1.5rem)] py-12">
        <Card className="glass-surface w-full max-w-md border-border">
          <CardHeader className="space-y-2 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/15 text-amber-400">
              <AlertCircle aria-hidden="true" className="h-6 w-6" />
            </div>
            <CardTitle className="text-2xl">{failure.title}</CardTitle>
            <CardDescription className="text-sm leading-relaxed">{failure.body}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Link
              href="/login"
              className="inline-flex h-11 min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span>Continue to Login</span>
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-[70vh] w-full max-w-6xl items-center justify-center px-[clamp(1rem,3vw,1.5rem)] py-12">
      <Card className="glass-surface w-full max-w-md border-primary/30 shadow-2xl shadow-primary/10">
        <CardHeader className="space-y-3 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-emerald-400/30 bg-emerald-500/15 text-emerald-400">
            <CheckCircle2 aria-hidden="true" className="h-7 w-7" />
          </div>
          <Badge variant="success" className="mx-auto w-fit">
            <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" />
            <span>Email Confirmed</span>
          </Badge>
          <CardTitle className="text-2xl">Your email is verified!</CardTitle>
          <CardDescription className="text-sm">Your CreatorPay account is ready.</CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          {verifiedHandle ? (
            <div className="rounded-xl border border-primary/25 bg-background/70 p-4 text-center">
              <p className="text-xs font-medium text-muted-foreground">
                Your permanent Creator Handle
              </p>
              <p className="mt-1 text-xl font-semibold tracking-tight text-foreground">
                @{verifiedHandle}
              </p>
              <p className="mt-1.5 text-xs text-primary">creatorpay.app/@{verifiedHandle}</p>
              <p className="mt-2 text-[11px] text-muted-foreground">
                Sign in anytime using your email address or @{verifiedHandle}.
              </p>
            </div>
          ) : null}

          <div className="space-y-2.5">
            <Link
              href="/login"
              className="inline-flex h-11 min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span>Continue to Login</span>
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
