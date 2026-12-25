import { createFileRoute } from "@tanstack/react-router";
import { GuestMerchantMenu } from "@/features/catalog/pages/GuestMerchantMenu";

export const Route = createFileRoute("/guest/merchant/$slug")({
  head: () => ({ meta: [{ title: "Order · Zentro" }] }),
  component: GuestMerchantMenu,
});
