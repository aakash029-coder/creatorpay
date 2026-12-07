import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { NotificationRow } from "@/lib/db/types";

export async function listUserNotifications(
  userId: string,
  options: { unreadOnly?: boolean; page?: number; limit?: number } = {}
): Promise<{ notifications: NotificationRow[]; unreadCount: number }> {
  const supabase = await createSupabaseServerClient();
  const page = Math.max(1, options.page ?? 1);
  const limit = Math.min(50, Math.max(1, options.limit ?? 20));
  const from = (page - 1) * limit;

  let query = supabase
    .from("notifications")
    .select("id, user_id, payment_id, type, title, message, is_read, read_at, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .range(from, from + limit - 1);

  if (options.unreadOnly) {
    query = query.eq("is_read", false);
  }

  const [listRes, unreadRes] = await Promise.all([
    query,
    supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("is_read", false),
  ]);

  if (listRes.error) {
    throw new Error("Could not load notifications.");
  }

  return {
    notifications: (listRes.data as NotificationRow[] | null) ?? [],
    unreadCount: unreadRes.count ?? 0,
  };
}

export async function updateNotificationReadStatus(
  userId: string,
  notificationId: string,
  isRead: boolean
): Promise<NotificationRow | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("notifications")
    .update({
      is_read: isRead,
      read_at: isRead ? new Date().toISOString() : null,
    })
    .eq("id", notificationId)
    .eq("user_id", userId)
    .select()
    .maybeSingle();

  if (error) {
    throw new Error("Could not update notification.");
  }

  return (data as NotificationRow | null) ?? null;
}

export async function markAllUserNotificationsRead(userId: string): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("notifications")
    .update({
      is_read: true,
      read_at: new Date().toISOString(),
    })
    .eq("user_id", userId)
    .eq("is_read", false);

  if (error) {
    throw new Error("Could not mark notifications as read.");
  }
}
