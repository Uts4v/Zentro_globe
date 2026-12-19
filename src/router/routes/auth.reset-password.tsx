import { createFileRoute } from "@tanstack/react-router";
import { ResetPassword } from "@/features/auth/pages/ResetPassword";

export const Route = createFileRoute("/auth/reset-password")({
  validateSearch: (s: Record<string, unknown>) => ({
    token: (s.token as string) || "",
  }),
  head: () => ({ meta: [{ title: "Set New Password · Zentro" }] }),
  component: ResetPassword,
});
