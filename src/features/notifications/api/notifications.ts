import { apiUrl, djangoFetch } from "@/shared/lib/django-api-base";
import { djangoHeaders as authHeaders } from "@/shared/lib/auth";
import type { Notification } from "../../../shared/types/api.types";
import { notificationsApiRoutes } from "./routes";

export const notificationApi = {
  list: async (): Promise<Notification[]> => {
    return djangoFetch<Notification[]>(apiUrl(notificationsApiRoutes.list), {
      headers: authHeaders(),
    });
  },

  markRead: async (id: string): Promise<void> => {
    await djangoFetch(apiUrl(notificationsApiRoutes.read(id)), {
      method: "PATCH",
      headers: authHeaders(),
    });
  },

  markAllRead: async (): Promise<void> => {
    await djangoFetch(apiUrl(notificationsApiRoutes.markAllRead), {
      method: "POST",
      headers: authHeaders(true),
      body: JSON.stringify({}),
    });
  },

  clearAll: async (): Promise<void> => {
    await djangoFetch(apiUrl(notificationsApiRoutes.clearAll), {
      method: "DELETE",
      headers: authHeaders(),
    });
  },

  unreadCount: async (): Promise<{ unread_count: number }> => {
    return djangoFetch<{ unread_count: number }>(apiUrl(notificationsApiRoutes.unreadCount), {
      headers: authHeaders(),
    });
  },
};
