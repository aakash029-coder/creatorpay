import { z } from "zod";
import { apiError, apiOk } from "@/lib/api/response";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { getPublicEnv } from "@/lib/config/env";
import { updateNotificationReadStatus } from "@/lib/db/notifications";

const bodySchema = z.object({
  isRead: z.boolean(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const env = getPublicEnv();
  if (env.NEXT_PUBLIC_APP_MODE === "demo") {
    return apiError("DEMO_READ_ONLY_API", "Demo notifications update locally.", 400);
  }

  const user = await getAuthenticatedUser();
  if (!user) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return apiError("INVALID_ID", "Invalid notification ID.", 400);
  }

  try {
    const body: unknown = await request.json();
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) {
      return apiError("INVALID_INPUT", "Expected { isRead: boolean }.", 400);
    }

    const updated = await updateNotificationReadStatus(user.id, id, parsed.data.isRead);
    if (!updated) {
      return apiError("NOT_FOUND", "Notification not found.", 404);
    }

    return apiOk({ notification: updated });
  } catch {
    return apiError("UPDATE_FAILED", "Could not update notification.", 400);
  }
}
