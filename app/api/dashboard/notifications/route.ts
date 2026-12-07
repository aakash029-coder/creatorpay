import { apiError, apiOk } from "@/lib/api/response";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { getPublicEnv } from "@/lib/config/env";
import { listUserNotifications, markAllUserNotificationsRead } from "@/lib/db/notifications";
import { createInitialDemoState } from "@/lib/demo/sample-data";

export async function GET(request: Request) {
  const env = getPublicEnv();
  const url = new URL(request.url);
  const unreadOnly = url.searchParams.get("unreadOnly") === "true";
  const page = Number(url.searchParams.get("page") || "1");

  if (env.NEXT_PUBLIC_APP_MODE === "demo") {
    const demo = createInitialDemoState().notifications;
    const filtered = unreadOnly ? demo.filter((n) => !n.isRead) : demo;
    return apiOk({
      mode: "demo",
      notifications: filtered,
      unreadCount: demo.filter((n) => !n.isRead).length,
    });
  }

  const user = await getAuthenticatedUser();
  if (!user) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }

  try {
    const data = await listUserNotifications(user.id, {
      unreadOnly,
      page: Number.isFinite(page) ? page : 1,
    });
    return apiOk({ mode: "production", ...data });
  } catch {
    return apiError("NOTIFICATIONS_LOAD_FAILED", "Could not load notifications.", 500);
  }
}

export async function PATCH() {
  const env = getPublicEnv();
  if (env.NEXT_PUBLIC_APP_MODE === "demo") {
    return apiOk({ mode: "demo", markedAllRead: true });
  }

  const user = await getAuthenticatedUser();
  if (!user) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }

  try {
    await markAllUserNotificationsRead(user.id);
    return apiOk({ mode: "production", markedAllRead: true });
  } catch {
    return apiError("NOTIFICATIONS_UPDATE_FAILED", "Could not mark all notifications as read.", 500);
  }
}
