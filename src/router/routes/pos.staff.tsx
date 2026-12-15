import { createFileRoute } from "@tanstack/react-router";
import StaffManagementScreen from "@/features/pos/staff/StaffManagementScreen";

export const Route = createFileRoute("/pos/staff")({
  component: StaffManagementScreen,
});
