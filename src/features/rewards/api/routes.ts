export const rewardApiRoutes = {
  list: (queryString: string) => `/loyalty/rewards/${queryString}`,
  redeem: (rewardId: string) => `/loyalty/rewards/${rewardId}/redeem/`,
} as const;
