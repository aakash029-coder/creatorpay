import { apiError, apiOk } from "@/lib/api/response";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { getPublicEnv } from "@/lib/config/env";
import { getOwnCreatorProfile } from "@/lib/db/creators";
import {
  ANALYTICS_MAX_ROWS,
  getCreatorPaymentsAndMetrics,
  listAllCreatorPayments,
} from "@/lib/db/payments";
import { computeVerifiedDashboardMetrics } from "@/lib/db/types";
import { createInitialDemoState } from "@/lib/demo/sample-data";

export async function GET(request: Request) {
  const env = getPublicEnv();
  const url = new URL(request.url);
  const status = url.searchParams.get("status") || undefined;
  const paymentType = url.searchParams.get("type") || undefined;
  const from = url.searchParams.get("from") || undefined;
  const to = url.searchParams.get("to") || undefined;
  const fetchAll = url.searchParams.get("all") === "true";
  const page = Number(url.searchParams.get("page") || "1");
  const limit = Number(url.searchParams.get("limit") || "20");

  if (env.NEXT_PUBLIC_APP_MODE === "demo") {
    const demo = createInitialDemoState();
    const metrics = computeVerifiedDashboardMetrics(
      demo.payments.map((p) => ({
        amount_base_units: p.amountBaseUnits.toString(),
        payment_type: p.paymentType,
        status: p.status,
        supporter_wallet_address: p.supporterWallet,
        network: "solana:devnet",
        transaction_signature: p.signature,
      }))
    );

    return apiOk({
      mode: "demo",
      metrics: {
        totalVerifiedCount: metrics.totalVerifiedCount,
        totalVerifiedBaseUnits: metrics.totalVerifiedBaseUnits.toString(),
        totalTipsBaseUnits: metrics.totalTipsBaseUnits.toString(),
        totalMembershipsBaseUnits: metrics.totalMembershipsBaseUnits.toString(),
        uniqueSupporters: metrics.uniqueSupporters,
      },
      payments: demo.payments.map((p) => ({
        ...p,
        amountBaseUnits: p.amountBaseUnits.toString(),
      })),
      totalCount: demo.payments.length,
      page: 1,
      limit: 20,
    });
  }

  const user = await getAuthenticatedUser();
  if (!user) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }

  const profile = await getOwnCreatorProfile(user.id);
  if (!profile) {
    return apiOk({
      mode: "production",
      metrics: {
        totalVerifiedCount: 0,
        totalVerifiedBaseUnits: "0",
        totalTipsBaseUnits: "0",
        totalMembershipsBaseUnits: "0",
        uniqueSupporters: 0,
      },
      payments: [],
      totalCount: 0,
      page: 1,
      limit: 20,
    });
  }

  try {
    if (fetchAll) {
      const { payments: allRows, truncated, maxRows } = await listAllCreatorPayments(profile.id, {
        status,
        paymentType,
        from,
        to,
      });
      const metrics = computeVerifiedDashboardMetrics(allRows);
      return apiOk({
        mode: "production",
        metrics: {
          totalVerifiedCount: metrics.totalVerifiedCount,
          totalVerifiedBaseUnits: metrics.totalVerifiedBaseUnits.toString(),
          totalTipsBaseUnits: metrics.totalTipsBaseUnits.toString(),
          totalMembershipsBaseUnits: metrics.totalMembershipsBaseUnits.toString(),
          uniqueSupporters: metrics.uniqueSupporters,
        },
        payments: allRows,
        totalCount: allRows.length,
        truncated,
        maxRows,
        page: 1,
        limit: allRows.length || 1,
        totalPages: 1,
      });
    }

    const data = await getCreatorPaymentsAndMetrics(profile.id, {
      status,
      paymentType,
      from,
      to,
      page: Number.isFinite(page) ? page : 1,
      limit: Number.isFinite(limit) ? limit : 20,
    });

    return apiOk({
      mode: "production",
      metrics: {
        totalVerifiedCount: data.metrics.totalVerifiedCount,
        totalVerifiedBaseUnits: data.metrics.totalVerifiedBaseUnits.toString(),
        totalTipsBaseUnits: data.metrics.totalTipsBaseUnits.toString(),
        totalMembershipsBaseUnits: data.metrics.totalMembershipsBaseUnits.toString(),
        uniqueSupporters: data.metrics.uniqueSupporters,
      },
      payments: data.payments,
      totalCount: data.totalCount,
      truncated: false,
      maxRows: ANALYTICS_MAX_ROWS,
      page: data.page,
      limit: data.limit,
      totalPages: Math.max(1, Math.ceil(data.totalCount / data.limit)),
    });
  } catch {
    return apiError("PAYMENTS_LOAD_FAILED", "Could not load creator payments.", 500);
  }
}
