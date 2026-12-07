"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Mail,
  RefreshCw,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { signupSchema } from "@/lib/validation/schemas";

interface SignupConfirmationState {
  email: string;
  handle: string;
  mode: "demo" | "production";
  message?: string;
}

const RESEND_COOLDOWN_SECONDS = 60;

export function SignupForm() {
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [confirmation, setConfirmation] = React.useState<SignupConfirmationState | null>(null);
  const [resending, setResending] = React.useState(false);
  const [resendCooldown, setResendCooldown] = React.useState(0);
  const [resendFeedback, setResendFeedback] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  React.useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;

    setError(null);
    setResendFeedback(null);

    const parsed = signupSchema.safeParse({
      fullName,
      email,
      password,
      confirmPassword,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please review the highlighted fields.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const json = (await response.json()) as {
        ok: boolean;
        data?: {
          mode?: "demo" | "production";
          email?: string;
          handle?: string;
          emailSent?: boolean;
          message?: string;
        };
        error?: { code?: string; message?: string };
      };

      if (!response.ok || !json.ok || !json.data?.handle) {
        setError(
          json.error?.message ?? "Could not complete your registration right now. Please try again."
        );
        return;
      }

      if (json.data.mode === "production" && !json.data.emailSent) {
        setError("Account could not send verification email right now. Please try again.");
        return;
      }

      setConfirmation({
        email: json.data.email ?? parsed.data.email,
        handle: json.data.handle,
        mode: json.data.mode ?? "production",
        message: json.data.message,
      });
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
    } catch {
      setError("Network connection interrupted. Please check your internet and try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResendEmail() {
    if (!confirmation || resending || resendCooldown > 0) return;

    setResending(true);
    setResendFeedback(null);
    try {
      const response = await fetch("/api/auth/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: confirmation.email }),
      });

      const json = (await response.json()) as {
        ok: boolean;
        data?: { cooldownSeconds?: number };
        error?: { message?: string };
      };

      if (!response.ok || !json.ok) {
        setResendFeedback({
          type: "error",
          text: json.error?.message ?? "Could not resend verification email right now.",
        });
        const retryAfter = response.headers.get("Retry-After");
        if (retryAfter && Number.isFinite(Number(retryAfter))) {
          setResendCooldown(Math.max(10, Number(retryAfter)));
        }
        return;
      }

      setResendCooldown(json.data?.cooldownSeconds ?? RESEND_COOLDOWN_SECONDS);
      setResendFeedback({
        type: "success",
        text: "Verification link sent. Check your inbox and spam folder.",
      });
    } catch {
      setResendFeedback({
        type: "error",
        text: "Network error while resending email. Please try again.",
      });
    } finally {
      setResending(false);
    }
  }

  function handleResetToDifferentEmail() {
    setConfirmation(null);
    setPassword("");
    setConfirmPassword("");
    setError(null);
    setResendFeedback(null);
    setResendCooldown(0);
  }

  if (confirmation) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-md"
      >
        <Card className="glass-surface border-primary/30 shadow-2xl shadow-primary/10">
          <CardHeader className="space-y-3 text-center">
            <div className="relative mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-primary/35 bg-primary/12 text-primary">
              <Mail aria-hidden="true" className="h-7 w-7" />
              <span
                aria-hidden="true"
                className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground"
              >
                1
              </span>
            </div>
            <Badge variant="success" className="mx-auto w-fit">
              <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Handle Reserved</span>
            </Badge>
            <CardTitle as="h1" className="text-2xl">
              Check your inbox
            </CardTitle>
            <CardDescription className="text-sm leading-relaxed">
              We&apos;ve sent a verification link to your email address.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="rounded-xl border border-border bg-background/70 px-4 py-3 text-center">
              <p className="text-xs text-muted-foreground">Verification email sent to</p>
              <p className="mt-0.5 break-all text-sm font-semibold text-foreground">
                {confirmation.email}
              </p>
            </div>

            <div className="rounded-xl border border-primary/25 bg-accent/35 px-4 py-3 text-center">
              <p className="text-xs font-medium text-muted-foreground">
                Your permanent Creator Handle
              </p>
              <p className="mt-0.5 text-lg font-semibold text-foreground">@{confirmation.handle}</p>
              <p className="mt-0.5 text-xs text-primary">creatorpay.app/@{confirmation.handle}</p>
            </div>

            <p className="text-center text-xs leading-relaxed text-muted-foreground">
              {confirmation.mode === "demo" && confirmation.message
                ? confirmation.message
                : "Please verify your email address to activate your CreatorPay account."}
            </p>

            {resendFeedback ? (
              <div
                role={resendFeedback.type === "error" ? "alert" : "status"}
                className={`flex items-start gap-2 rounded-lg border p-3 text-xs ${
                  resendFeedback.type === "error"
                    ? "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/60 dark:text-rose-300"
                    : "border-primary/30 bg-accent/60 text-accent-foreground"
                }`}
              >
                {resendFeedback.type === "error" ? (
                  <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <span>{resendFeedback.text}</span>
              </div>
            ) : null}

            <div className="space-y-2.5 pt-1">
              {confirmation.mode === "production" ? (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  size="lg"
                  disabled={resending || resendCooldown > 0}
                  onClick={() => void handleResendEmail()}
                >
                  {resending ? (
                    <>
                      <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                      <span>Sending verification email...</span>
                    </>
                  ) : resendCooldown > 0 ? (
                    <>
                      <RefreshCw aria-hidden="true" className="h-4 w-4" />
                      <span>Resend verification email ({resendCooldown}s)</span>
                    </>
                  ) : (
                    <>
                      <RefreshCw aria-hidden="true" className="h-4 w-4" />
                      <span>Resend verification email</span>
                    </>
                  )}
                </Button>
              ) : null}

              <Link
                href="/login"
                className="inline-flex h-11 min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span>Back to login</span>
              </Link>

              <button
                type="button"
                onClick={handleResetToDifferentEmail}
                className="inline-flex w-full items-center justify-center gap-1.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Use a different email address</span>
              </button>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    );
  }

  return (
    <Card className="glass-surface w-full max-w-md border-border/80">
      <CardHeader className="space-y-2">
        <div className="flex items-center gap-2 text-primary">
          <UserPlus aria-hidden="true" className="h-4 w-4" />
          <span className="text-xs font-medium">Get Started Free</span>
        </div>
        <CardTitle as="h1" className="text-2xl">
          Create your CreatorPay account
        </CardTitle>
        <CardDescription>
          Enter your name, email, and password. Your permanent Creator Handle is generated
          automatically on signup.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="signup-full-name">Full name</Label>
            <Input
              id="signup-full-name"
              name="fullName"
              autoComplete="name"
              placeholder="Rahul Sharma"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              disabled={loading}
              maxLength={80}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="signup-email">Email address</Label>
            <Input
              id="signup-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="signup-password">Password</Label>
            <div className="relative">
              <Input
                id="signup-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="At least 8 characters with a letter & number"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading}
                className="pr-10"
                required
              />
              <button
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {showPassword ? (
                  <EyeOff aria-hidden="true" className="h-4 w-4" />
                ) : (
                  <Eye aria-hidden="true" className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="signup-confirm-password">Confirm password</Label>
            <div className="relative">
              <Input
                id="signup-confirm-password"
                name="confirmPassword"
                type={showConfirmPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Repeat your password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={loading}
                className="pr-10"
                required
              />
              <button
                type="button"
                aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {showConfirmPassword ? (
                  <EyeOff aria-hidden="true" className="h-4 w-4" />
                ) : (
                  <Eye aria-hidden="true" className="h-4 w-4" />
                )}
              </button>
            </div>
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

          <Button type="submit" className="w-full" size="lg" disabled={loading}>
            {loading ? (
              <>
                <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                <span>Creating account...</span>
              </>
            ) : (
              <span>Create Account</span>
            )}
          </Button>
        </form>

        <p className="mt-5 text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-primary underline-offset-4 hover:underline">
            Sign in
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
