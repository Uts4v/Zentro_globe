import { createFileRoute } from "@tanstack/react-router";
import { AIPage } from "@/features/ai/pages/AIPage";

export const Route = createFileRoute("/merchant/ai")({
  head: () => ({ meta: [{ title: "AI Assistant · Merchant · Zentro" }] }),
  component: AIPage,
});