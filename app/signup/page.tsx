import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignupForm } from "@/components/auth/signup-form";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { getPublicEnv } from "@/lib/config/env";

export const metadata: Metadata = {
  title: "Create your account",
  description:
    "Sign up for CreatorPay and automatically receive your permanent USDC Creator Handle.",
};

export default async function SignupPage() {
  const env = getPublicEnv();
  if (env.NEXT_PUBLIC_APP_MODE === "production") {
    const user = await getAuthenticatedUser();
    if (user) {
      redirect("/dashboard");
    }
  }

  return (
    <div className="mx-auto flex min-h-[70vh] w-full max-w-6xl items-center justify-center px-[clamp(1rem,3vw,1.5rem)] py-12">
      <SignupForm />
    </div>
  );
}
