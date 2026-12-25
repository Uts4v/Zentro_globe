import { createFileRoute } from "@tanstack/react-router";
import { requireAuth } from "@/router/guards/auth-guard";
import { NotificationsPage } from "@/features/notifications/pages/NotificationsPage";

export const Route = createFileRoute("/notifications")({
  beforeLoad: requireAuth,
  head: () => ({ meta: [{ title: "Notifications · Zentro" }] }),
  component: NotificationsPage,
});
