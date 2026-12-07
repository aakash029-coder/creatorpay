import { getAuthenticatedUser } from "@/lib/auth/session";
import { getPublicEnv, getServerEnv } from "@/lib/config/env";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export interface AdminSessionContext {
  userId: string;
  email: string;
  mode: "demo" | "production";
}

/**
 * Enforces server-side administrator authorization.
 * Production requires users.role === 'admin' AND users.account_status === 'active'
 * (and respects ADMIN_ALLOWED_EMAILS allowlist when configured).
 */
export async function requireAdminUser(): Promise<AdminSessionContext | null> {
  const pubEnv = getPublicEnv();
  if (pubEnv.NEXT_PUBLIC_APP_MODE === "demo") {
    return {
      userId: "demo-admin-id",
      email: "admin-preview@example.com",
      mode: "demo",
    };
  }

  const user = await getAuthenticatedUser();
  if (!user) {
    return null;
  }

  const serverEnv = getServerEnv();
  if (serverEnv.ADMIN_ALLOWED_EMAILS) {
    const allowed = serverEnv.ADMIN_ALLOWED_EMAILS.split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (allowed.length > 0 && !allowed.includes(user.email.toLowerCase())) {
      return null;
    }
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("users")
    .select("id, email, role, account_status")
    .eq("id", user.id)
    .maybeSingle();

  if (error || !data || data.role !== "admin" || data.account_status !== "active") {
    return null;
  }

  return {
    userId: data.id as string,
    email: data.email as string,
    mode: "production",
  };
}
