export const punchCardsApiRoutes = {
  history: (suffix: string) => `/loyalty/merchant/punch-cards/history/${suffix}`,
  generateProof: (id: string) => `/loyalty/punch-cards/${id}/generate-proof/`,
  confirmProof: "/loyalty/punch-cards/confirm-proof/",
  merchantList: "/loyalty/merchant/punch-cards/",
  merchantCreate: "/loyalty/merchant/punch-cards/create/",
  merchantUpdate: (id: string) => `/loyalty/merchant/punch-cards/${id}/`,
  customerList: (merchantId: string) => `/loyalty/punch-cards/?merchant=${merchantId}`,
  customerRedeem: (id: string) => `/loyalty/punch-cards/${id}/redeem/`,
} as const;
