import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { getAuthenticatedUser, sanitizeRedirectPath } from "@/lib/auth/session";
import { getPublicEnv } from "@/lib/config/env";

export const metadata: Metadata = {
  title: "Log in",
  description: "Log in to your CreatorPay creator account using email or Creator Handle.",
};

interface LoginPageProps {
  searchParams: Promise<{ redirect?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const safeRedirect = sanitizeRedirectPath(params.redirect, "/dashboard");
  const env = getPublicEnv();

  if (env.NEXT_PUBLIC_APP_MODE === "production") {
    const user = await getAuthenticatedUser();
    if (user) {
      redirect(safeRedirect);
    }
  }

  return (
    <div className="mx-auto flex min-h-[70vh] w-full max-w-6xl items-center justify-center px-[clamp(1rem,3vw,1.5rem)] py-12">
      <LoginForm redirectTo={safeRedirect} />
    </div>
  );
}
