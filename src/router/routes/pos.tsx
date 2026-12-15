import { createFileRoute, Outlet } from "@tanstack/react-router";
import PosLayout from "@/features/pos/layout/PosLayout";

export const Route = createFileRoute("/pos")({
  component: PosLayout,
});
