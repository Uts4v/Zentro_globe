export const cardsApiRoutes = {
  cardDesign: "/loyalty/merchant/card-design/",
  publishCardDesign: "/loyalty/merchant/card-design/publish/",
  membershipCards: "/loyalty/membership-cards/",
  qr: (merchantSlug: string) => `/customer/memberships/${merchantSlug}/qr/`,
  membershipDetail: (merchantSlug: string) => `/customer/memberships/${merchantSlug}/`,
  resolveQr: (token: string) => `/loyalty/qr/${token}/`,
} as const;
