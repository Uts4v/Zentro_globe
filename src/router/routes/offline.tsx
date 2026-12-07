import { createFileRoute } from "@tanstack/react-router";
import { OfflinePage } from "@/features/pwa/pages/OfflinePage";

export const Route = createFileRoute("/offline")({
  head: () => ({ meta: [{ title: "Offline · Zentro" }] }),
  component: OfflinePage,
});
