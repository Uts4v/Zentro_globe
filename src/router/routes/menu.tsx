import { createFileRoute } from "@tanstack/react-router";
import { requireAuth } from "@/router/guards/auth-guard";
import { MenuPage } from "@/features/catalog/pages/MenuPage";

export const Route = createFileRoute("/menu")({
  beforeLoad: requireAuth,
  head: () => ({
    meta: [
      { title: "Zentro — Menu" },
      { name: "description", content: "Browse the menu and add items to your cart." },
    ],
  }),
  component: MenuPage,
});
