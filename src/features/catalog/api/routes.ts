export const catalogApiRoutes = {
  myItems: "/merchants/menu-items/my-items/",
  scanMenu: "/merchants/menu-items/scan-menu/",
  items: "/merchants/menu-items/",
  item: (id: string) => `/merchants/menu-items/${id}/`,
  toggleAvailability: (id: string) => `/merchants/menu-items/${id}/toggle-availability/`,
  forMerchant: (merchantId: string | number) => `/merchants/${merchantId}/menu/`,
  catalog: (merchantId: string | number, queryString: string) =>
    `/merchants/${merchantId}/menu/catalog/${queryString}`,
  categories: "/merchants/categories/",
  category: (id: string) => `/merchants/categories/${id}/`,
  reorderCategories: "/merchants/categories/reorder/",
  optionGroups: (menuItemId: string | number) =>
    `/merchants/menu-items/${menuItemId}/option-groups/`,
  optionGroup: (menuItemId: string | number, groupId: string | number) =>
    `/merchants/menu-items/${menuItemId}/option-groups/${groupId}/`,
  options: (menuItemId: string | number, groupId: string | number) =>
    `/merchants/menu-items/${menuItemId}/option-groups/${groupId}/options/`,
  option: (menuItemId: string | number, groupId: string | number, optionId: string | number) =>
    `/merchants/menu-items/${menuItemId}/option-groups/${groupId}/options/${optionId}/`,
  pdfMenu: "/merchants/pdf-menu/",
  resolve: (slug: string, token: string) => `/merchants/public/${slug}/pdf-menu/${token}/`,
  forSlug: (slug: string) => `/loyalty/specials/${slug}/`,
  merchantSpecials: "/loyalty/merchant/specials/",
  merchantSpecial: (id: string) => `/loyalty/merchant/specials/${id}/`,
} as const;
