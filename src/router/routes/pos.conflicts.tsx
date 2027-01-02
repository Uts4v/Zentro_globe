import { createFileRoute } from "@tanstack/react-router";
import ConflictResolver from "@/features/pos/offline/ConflictResolver";

export const Route = createFileRoute("/pos/conflicts")({
  component: ConflictResolver,
});
