export const discoveryApiRoutes = {
  nearby: (params: URLSearchParams) => `/merchants/nearby/?${params}`,
} as const;
