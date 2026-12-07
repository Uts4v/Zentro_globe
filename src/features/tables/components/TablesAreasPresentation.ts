export function suggestPrefix(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "";
  return words.length === 1
    ? words[0][0].toUpperCase()
    : words
        .map((w) => w[0].toUpperCase())
        .join("")
        .slice(0, 3);
}

export const emptyBulk = { count: "", prefix: "", start: "1", seats: "4" };

export const toBulk = (b: typeof emptyBulk) => ({
  table_count: Number(b.count) || 0,
  prefix: b.prefix.trim(),
  start_number: Number(b.start) || 1,
  seats: Number(b.seats) || 4,
});
