import { createFileRoute } from "@tanstack/react-router";
import { ForgotPassword } from "@/features/auth/pages/ForgotPassword";

export const Route = createFileRoute("/auth/forgot-password")({
  head: () => ({ meta: [{ title: "Reset Password · Zentro" }] }),
  component: ForgotPassword,
});
