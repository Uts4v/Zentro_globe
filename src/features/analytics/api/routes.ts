export const analyticsApiRoutes = {
  merchant: (queryString: string) => `/merchants/analytics/?${queryString}`,
} as const;
