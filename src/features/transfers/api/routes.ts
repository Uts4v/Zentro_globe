export const transfersApiRoutes = {
  create: "/loyalty/transfers/create/",
  customerList: (value: string) => `/loyalty/transfers/${value}`,
  merchantList: "/loyalty/merchant/transfers/",
} as const;
