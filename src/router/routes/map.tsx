import { createFileRoute } from "@tanstack/react-router";
import { requireAuth } from "@/router/guards/auth-guard";
import { MapPage } from "@/features/store-locator/pages/MapPage";

export const Route = createFileRoute("/map")({
  beforeLoad: requireAuth,
  head: () => ({ meta: [{ title: "Discover · Zentro" }] }),
  component: MapPage,
});
