import { createFileRoute } from "@tanstack/react-router";
import { PosPreparationAreaPage } from "@/features/preparation/pages/PosPreparationAreaPage";

export const Route = createFileRoute("/pos/preparation/$areaId")({
  component: PosPreparationAreaPage,
});
