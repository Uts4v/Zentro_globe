export const notificationsApiRoutes = {
  list: "/notifications/",
  read: (id: string) => `/notifications/${id}/read/`,
  markAllRead: "/notifications/read-all/",
  clearAll: "/notifications/clear/",
  unreadCount: "/notifications/unread-count/",
} as const;
