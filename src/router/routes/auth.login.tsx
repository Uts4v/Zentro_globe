import { createFileRoute } from "@tanstack/react-router";
import { CustomerLogin } from "@/features/auth/pages/CustomerLogin";

export const Route = createFileRoute("/auth/login")({
  validateSearch: (search: Record<string, unknown>) => ({
    redirect: (search.redirect as string) || undefined,
  }),
  head: () => ({ meta: [{ title: "Customer Sign In · Zentro" }] }),
  component: CustomerLogin,
});
