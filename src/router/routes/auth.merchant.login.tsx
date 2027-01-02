import { createFileRoute } from "@tanstack/react-router";
import { MerchantLogin } from "@/features/auth/pages/MerchantLogin";

export const Route = createFileRoute("/auth/merchant/login")({
  validateSearch: (search: Record<string, unknown>) => ({
    redirect: (search.redirect as string) || undefined,
  }),
  head: () => ({ meta: [{ title: "Merchant Sign In · Zentro" }] }),
  component: MerchantLogin,
});
