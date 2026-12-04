import { createFileRoute } from "@tanstack/react-router";
import { PosReportsLayout } from "@/layouts/PosReportsLayout";

export const Route = createFileRoute("/pos/reports")({
  component: PosReportsLayout,
});
