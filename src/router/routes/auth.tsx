import { createFileRoute } from "@tanstack/react-router";
import { CustomerAuthLayout } from "@/layouts/CustomerAuthLayout";

export const Route = createFileRoute("/auth")({
  head: () => ({ meta: [{ title: "Sign In · Zentro" }] }),
  component: CustomerAuthLayout,
});
