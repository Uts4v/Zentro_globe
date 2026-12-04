export const customerManagementApiRoutes = {
  profile: "/auth/me/",
  wallet: (merchantId: string) => `/loyalty/wallets/mine/?merchant=${merchantId}`,
  listWallets: "/loyalty/wallets/",
  joinMerchant: "/loyalty/merchant-profiles/join/",
  joinedMerchants: "/loyalty/merchant-profiles/joined/",
  merchantCustomers: "/loyalty/merchant/customers/",
} as const;
