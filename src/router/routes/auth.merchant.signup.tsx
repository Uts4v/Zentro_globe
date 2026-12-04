import { createFileRoute } from "@tanstack/react-router";
import { MerchantSignup } from "@/features/auth/pages/MerchantSignup";

export const Route = createFileRoute("/auth/merchant/signup")({
  validateSearch: (search: Record<string, unknown>) => ({
    redirect: (search.redirect as string) || undefined,
  }),
  head: () => ({ meta: [{ title: "Merchant Sign Up · Zentro" }] }),
  component: MerchantSignup,
});
