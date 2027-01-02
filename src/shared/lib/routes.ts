// Navigation URLs. TanStack file-route IDs remain in the route declarations.
export const appRoutes = {
  home: "/",
  contact: "/contact",
  auth: "/auth",
  customerLogin: "/auth/login",
  customerSignup: "/auth/signup",
  forgotPassword: "/auth/forgot-password",
  merchantAuth: "/auth/merchant",
  merchantLogin: "/auth/merchant/login",
  merchantSignup: "/auth/merchant/signup",
  merchant: "/merchant",
  merchantOnboarding: "/merchant/onboarding",
  pos: "/pos",
} as const;
