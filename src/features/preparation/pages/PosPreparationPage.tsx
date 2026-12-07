import { Outlet, useRouterState } from "@tanstack/react-router";
import PreparationAreaListPage from "@/features/preparation/screens/PreparationAreaListPage";

export function PosPreparationPage() {
  const { location } = useRouterState();
  const isChildActive = location.pathname !== "/pos/preparation";

  if (isChildActive) return <Outlet />;
  return <PreparationAreaListPage />;
}
