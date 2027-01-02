import { createFileRoute } from "@tanstack/react-router";
import { CustomerSignup } from "@/features/auth/pages/CustomerSignup";

export const Route = createFileRoute("/auth/signup")({
  validateSearch: (search: Record<string, unknown>) => ({
    redirect: (search.redirect as string) || undefined,
  }),
  head: () => ({ meta: [{ title: "Customer Sign Up · Zentro" }] }),
  component: CustomerSignup,
});
