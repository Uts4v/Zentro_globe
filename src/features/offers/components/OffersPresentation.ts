export type Place =
  | { kind: "any" }
  | { kind: "near"; lat: number; lng: number }
  | { kind: "area"; city: string; area: string };

export const chip =
  "inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-[13px] font-semibold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export const chipOff = "border border-border bg-card text-foreground hover:bg-muted";

export const chipOn = "bg-primary text-primary-foreground";
