import { createFileRoute } from "@tanstack/react-router";
import { MerchantEntryLayout } from "@/layouts/MerchantEntryLayout";

export const Route = createFileRoute("/m/$slug")({
  head: () => ({ meta: [{ title: "Store · Zentro" }] }),
  component: MerchantEntryLayout,
});
