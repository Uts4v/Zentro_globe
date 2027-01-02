import { createFileRoute } from "@tanstack/react-router";
import { ContactPage } from "@/features/contact/pages/ContactPage";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Contact Us — Zentro" },
      {
        name: "description",
        content:
          "Get in touch with the Zentro team for café and restaurant POS demos, onboarding, partnerships, or support.",
      },
    ],
  }),
  component: ContactPage,
});
