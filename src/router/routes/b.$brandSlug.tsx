import { createFileRoute } from "@tanstack/react-router";
import { PublicBrandPage } from "@/features/brands/pages/PublicBrandPage";

export const Route = createFileRoute("/b/$brandSlug")({
  head: () => ({ meta: [{ title: "Brand · Zentro" }] }),
  component: PublicBrandPage,
});
