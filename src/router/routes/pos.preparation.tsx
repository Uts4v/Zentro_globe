import { createFileRoute } from "@tanstack/react-router";
import { PosPreparationPage } from "@/features/preparation/pages/PosPreparationPage";

export const Route = createFileRoute("/pos/preparation")({
  component: PosPreparationPage,
});
