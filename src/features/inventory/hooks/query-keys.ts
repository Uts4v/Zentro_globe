export const QK = {
  all: ["inventory"] as const,
  root: (token: string) => ["inventory", "root", token] as const,
  refs: (name: string) => ["inventory", "refs", name] as const,
};
