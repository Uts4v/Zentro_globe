export const loyaltyEngineApiRoutes = {
  leaderboard: (queryString: URLSearchParams) => `/loyalty/leaderboard/?${queryString}`,
  rules: "/loyalty/rules/",
  merchantRewards: "/loyalty/rewards/merchant/",
  createReward: "/loyalty/rewards/create/",
  reward: (id: string) => `/loyalty/rewards/${id}/`,
  confirmRedemption: "/loyalty/redemptions/confirm/",
  redemptions: "/loyalty/redemptions/merchant/",
} as const;
