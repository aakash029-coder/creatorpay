"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2, Lock, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isEmailLike, loginSchema } from "@/lib/validation/schemas";

interface LoginFormProps {
  redirectTo?: string;
}

export function LoginForm({ redirectTo = "/dashboard" }: LoginFormProps) {
  const router = useRouter();
  const [identifier, setIdentifier] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [submittedNotice, setSubmittedNotice] = React.useState<string | null>(null);
  const [unverifiedEmail, setUnverifiedEmail] = React.useState<string | null>(null);
  const [resending, setResending] = React.useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;

    setError(null);
    setSubmittedNotice(null);
    setUnverifiedEmail(null);

    const parsed = loginSchema.safeParse({ identifier, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check your login details.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: parsed.data.identifier,
          password: parsed.data.password,
          redirectTo,
        }),
      });

      const json = (await response.json()) as {
        ok: boolean;
        data?: {
          mode?: "demo" | "production";
          authenticated?: boolean;
          redirectTo?: string;
          message?: string;
        };
        error?: { code?: string; message?: string };
      };

      if (!response.ok || !json.ok) {
        if (json.error?.code === "EMAIL_NOT_VERIFIED" && isEmailLike(parsed.data.identifier)) {
          setUnverifiedEmail(parsed.data.identifier.trim().toLowerCase());
        }
        setError(json.error?.message ?? "Could not sign in right now. Please try again.");
        return;
      }

      if (json.data?.mode === "demo") {
        setSubmittedNotice(
          json.data.message ??
            "Demo Mode active: credentials validated locally. Switch to production mode for Supabase sign-in."
        );
        return;
      }

      router.push(json.data?.redirectTo ?? "/dashboard");
      router.refresh();
    } catch {
      setError("Unable to connect to authentication service. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResendFromLogin() {
    if (!unverifiedEmail || resending) return;
    setResending(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: unverifiedEmail }),
      });
      const json = (await response.json()) as {
        ok: boolean;
        error?: { message?: string };
      };
      if (!response.ok || !json.ok) {
        setError(json.error?.message ?? "Could not send verification email.");
        return;
      }
      setSubmittedNotice(`Verification link sent to ${unverifiedEmail}. Check your inbox.`);
      setUnverifiedEmail(null);
    } catch {
      setError("Network error while sending verification email.");
    } finally {
      setResending(false);
    }
  }

  return (
    <Card className="glass-surface w-full max-w-md border-border/80">
      <CardHeader className="space-y-2">
        <div className="flex items-center gap-2 text-primary">
          <Lock aria-hidden="true" className="h-4 w-4" />
          <span className="text-xs font-medium">Creator Account</span>
        </div>
        <CardTitle as="h1" className="text-2xl">
          Log in to CreatorPay
        </CardTitle>
        <CardDescription>
          Sign in with your email address or permanent Creator Handle to access your dashboard.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="login-identifier">Email address or Creator Handle</Label>
            <Input
              id="login-identifier"
              name="identifier"
              type="text"
              autoComplete="username"
              placeholder="you@example.com or @rahul48291"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              disabled={loading}
              aria-invalid={Boolean(error)}
              required
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="login-password">Password</Label>
              <Link
                href="/forgot-password"
                className="text-xs font-medium text-primary underline-offset-4 hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <Input
                id="login-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading}
                aria-invalid={Boolean(error)}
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

          {error ? (
            <div
              role="alert"
              className="space-y-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/60 dark:text-rose-300"
            >
              <div className="flex items-start gap-2">
                <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
              {unverifiedEmail ? (
                <button
                  type="button"
                  disabled={resending}
                  onClick={() => void handleResendFromLogin()}
                  className="inline-flex items-center gap-1.5 font-medium underline underline-offset-2 hover:opacity-90"
                >
                  <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>{resending ? "Sending..." : "Resend verification email"}</span>
                </button>
              ) : null}
            </div>
          ) : null}

          {submittedNotice ? (
            <div
              role="status"
              className="flex items-start gap-2 rounded-lg border border-primary/30 bg-accent/60 p-3 text-xs text-accent-foreground"
            >
              <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{submittedNotice}</span>
            </div>
          ) : null}

          <Button type="submit" className="w-full" size="lg" disabled={loading}>
            {loading ? (
              <>
                <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                <span>Signing in...</span>
              </>
            ) : (
              <span>Sign In</span>
            )}
          </Button>
        </form>

        <p className="mt-5 text-center text-sm text-muted-foreground">
          New to CreatorPay?{" "}
          <Link href="/signup" className="font-medium text-primary underline-offset-4 hover:underline">
            Create Account
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
