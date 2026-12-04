import { createFileRoute } from "@tanstack/react-router";
import { PdfMenuPage } from "@/features/catalog/pages/PdfMenuPage";

export const Route = createFileRoute("/m/$slug/pdf-menu/$token")({
  head: () => ({ meta: [{ title: "Menu · Zentro" }] }),
  component: PdfMenuPage,
});
