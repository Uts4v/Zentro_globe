export const reportsApiRoutes = {
  sales: (queryString: string) => `/pos/reports/sales/${queryString}`,
  fiscal: (queryString: string) => `/pos/reports/fiscal/${queryString}`,
  items: (queryString: string) => `/pos/reports/items/${queryString}`,
  payments: (queryString: string) => `/pos/reports/payments/${queryString}`,
  analytics: (queryString: string) => `/pos/reports/analytics/${queryString}`,
  history: "/pos/reports/history/",
  recordExport: "/pos/reports/record-export/",
  exportCsv: (queryString: string) => `/pos/reports/export/csv/${queryString}`,
  exportPdf: (queryString: string) => `/pos/reports/export/pdf/${queryString}`,
} as const;
