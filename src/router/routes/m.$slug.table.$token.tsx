import { createFileRoute } from "@tanstack/react-router";
import { TableQRScanPage } from "@/features/transactions/pages/TableQRScanPage";

export const Route = createFileRoute("/m/$slug/table/$token")({
  head: () => ({ meta: [{ title: "Order · Zentro" }] }),
  component: TableQRScanPage,
});
