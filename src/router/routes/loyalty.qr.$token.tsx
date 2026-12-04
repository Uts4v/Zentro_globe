import { createFileRoute } from "@tanstack/react-router";
import { LoyaltyQrPage } from "@/features/cards/pages/LoyaltyQrPage";

export const Route = createFileRoute("/loyalty/qr/$token")({
  head: () => ({ meta: [{ title: "Membership QR · Zentro" }] }),
  component: LoyaltyQrPage,
});
