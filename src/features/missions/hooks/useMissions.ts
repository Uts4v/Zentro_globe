import { useEffect, useState } from "react";
import type { MissionView } from "@/shared/types/api.types";
import { missionApi } from "../api/missions";

export function useMissions() {
  const [missions, setMissions] = useState<MissionView[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    missionApi
      .myMissions()
      .then(setMissions)
      .catch(() => setMissions([]))
      .finally(() => setLoading(false));
  }, []);

  return { missions, loading };
}
