import { createFileRoute } from "@tanstack/react-router";
import ZReportScreen from "@/features/pos/reports/ZReportScreen";

export const Route = createFileRoute("/pos/reports/z-report")({
  component: ZReportScreen,
});
