import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "@/features/dashboard/pages/HomePage";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Zentro — Smart Dining, Loyalty Rewards & POS" },
      {
        name: "description",
        content:
          "Scan table QR codes to order with zero app download, collect loyalty stamps, and unlock exclusive rewards at your favorite cafés.",
      },
    ],
  }),
  component: HomePage,
});
