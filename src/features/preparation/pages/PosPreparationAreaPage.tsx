import { getRouteApi } from "@tanstack/react-router";
import PreparationAreaScreen from "@/features/preparation/screens/PreparationAreaScreen";

const routeApi = getRouteApi("/pos/preparation/$areaId");

export function PosPreparationAreaPage() {
  const { areaId } = routeApi.useParams();
  return <PreparationAreaScreen areaId={Number(areaId)} />;
}
