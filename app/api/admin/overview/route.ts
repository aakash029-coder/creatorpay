import { apiError, apiOk } from "@/lib/api/response";
import { requireAdminUser } from "@/lib/auth/admin";
import { createInitialDemoState } from "@/lib/demo/sample-data";
import { sumBaseUnits } from "@/lib/money/usdc";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export async function GET() {
  const adminSession = await requireAdminUser();
  if (!adminSession) {
    return apiError("FORBIDDEN", "Administrator authorization required.", 403);
  }

  if (adminSession.mode === "demo") {
    const demo = createInitialDemoState();
    const confirmed = demo.payments.filter((p) => p.status === "confirmed");
    const volume = sumBaseUnits(confirmed.map((p) => p.amountBaseUnits));

    return apiOk({
      mode: "demo",
      health: { status: "ok", network: "solana:devnet" },
      totals: {
        creators: 1,
        profiles: 1,
        verifiedPayments: confirmed.length,
        verifiedVolumeBaseUnits: volume.toString(),
      },
      creators: [
        {
          id: "demo-creator-1",
          userId: "demo-user-1",
          username: demo.profile.username,
          displayName: demo.profile.displayName,
          isPublic: demo.profile.isPublic,
          accountStatus: "active",
        },
      ],
      verificationFailures: demo.payments
        .filter((p) => p.status === "failed" || p.status === "rejected")
        .map((p) => ({
          id: p.id,
          status: p.status,
          reason: "Sample entry",
          createdAt: p.createdAt,
        })),
      abuseReports: [
        {
          id: "demo-report-1",
          creatorUsername: demo.profile.username,
          reason: "Sample moderation queue item (Demo)",
          status: "open",
          createdAt: "2026-12-05T10:00:00Z",
        },
      ],
      auditLogs: [
        {
          id: "demo-audit-1",
          action: "demo_preview_initialized",
          targetType: "system",
          targetId: "demo",
          createdAt: "2026-12-05T09:00:00Z",
        },
      ],
    });
  }

  const admin = createSupabaseAdminClient();
  const [usersRes, profilesRes, confirmedRes, failuresRes, reportsRes, logsRes] =
    await Promise.all([
      admin.from("users").select("id", { count: "exact", head: true }),
      admin
        .from("creator_profiles")
        .select("id, user_id, username, display_name, is_public, users(account_status)", {
          count: "exact",
        })
        .order("created_at", { ascending: false })
        .limit(20),
      admin
        .from("payments")
        .select("amount_base_units", { count: "exact" })
        .eq("status", "confirmed"),
      admin
        .from("payments")
        .select("id, status, failure_reason, created_at")
        .in("status", ["failed", "rejected"])
        .order("created_at", { ascending: false })
        .limit(10),
      admin
        .from("abuse_reports")
        .select("id, reason, status, created_at, creator_profiles(username)")
        .order("created_at", { ascending: false })
        .limit(15),
      admin
        .from("admin_audit_logs")
        .select("id, action, target_type, target_id, created_at")
        .order("created_at", { ascending: false })
        .limit(15),
    ]);

  const totalVolume = sumBaseUnits(
    (confirmedRes.data ?? []).map((r) => BigInt(r.amount_base_units))
  );

  return apiOk({
    mode: "production",
    health: { status: "ok", network: process.env.NEXT_PUBLIC_SOLANA_NETWORK ?? "solana:devnet" },
    totals: {
      creators: usersRes.count ?? 0,
      profiles: profilesRes.count ?? 0,
      verifiedPayments: confirmedRes.count ?? 0,
      verifiedVolumeBaseUnits: totalVolume.toString(),
    },
    creators: (profilesRes.data ?? []).map((cp) => {
      const userInfo = Array.isArray(cp.users) ? cp.users[0] : cp.users;
      return {
        id: cp.id,
        userId: cp.user_id,
        username: cp.username,
        displayName: cp.display_name,
        isPublic: cp.is_public,
        accountStatus: userInfo?.account_status ?? "active",
      };
    }),
    verificationFailures: (failuresRes.data ?? []).map((f) => ({
      id: f.id,
      status: f.status,
      reason: f.failure_reason ?? "Verification failed",
      createdAt: f.created_at,
    })),
    abuseReports: (reportsRes.data ?? []).map((r) => {
      const cp = Array.isArray(r.creator_profiles)
        ? r.creator_profiles[0]
        : r.creator_profiles;
      return {
        id: r.id,
        creatorUsername: cp?.username ?? "unknown",
        reason: r.reason,
        status: r.status,
        createdAt: r.created_at,
      };
    }),
    auditLogs: (logsRes.data ?? []).map((l) => ({
      id: l.id,
      action: l.action,
      targetType: l.target_type,
      targetId: l.target_id,
      createdAt: l.created_at,
    })),
  });
}
