export const missionsApiRoutes = {
  myMissions: (value: string) => `/loyalty/missions/my-missions/${value}`,
  merchantMissions: "/loyalty/missions/merchant/",
  create: "/loyalty/missions/create/",
  update: (id: string) => `/loyalty/missions/${id}/`,
} as const;
