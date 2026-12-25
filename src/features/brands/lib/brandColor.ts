const FALLBACK_BRAND_COLORS = [
  "#7c2d12",
  "#6d28d9",
  "#0f766e",
  "#b45309",
  "#9d174d",
  "#1d4ed8",
  "#4d7c0f",
  "#a21caf",
];

function normalizeHex(value?: string | null): string | null {
  if (!value) return null;
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value.trim());
  if (!match) return null;
  const hex = match[1].toLowerCase();
  return `#${hex.length === 3 ? [...hex].map((char) => char + char).join("") : hex}`;
}

function hashString(value: string): number {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }
  return hash;
}

function hexToRgb(hex: string): [number, number, number] {
  return [
    Number.parseInt(hex.slice(1, 3), 16),
    Number.parseInt(hex.slice(3, 5), 16),
    Number.parseInt(hex.slice(5, 7), 16),
  ];
}

function channelLuminance(channel: number): number {
  const value = channel / 255;
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance(red: number, green: number, blue: number): number {
  return (
    0.2126 * channelLuminance(red) +
    0.7152 * channelLuminance(green) +
    0.0722 * channelLuminance(blue)
  );
}

function toHex(red: number, green: number, blue: number): string {
  const part = (value: number) =>
    Math.max(0, Math.min(255, Math.round(value)))
      .toString(16)
      .padStart(2, "0");
  return `#${part(red)}${part(green)}${part(blue)}`;
}

export function resolveBrandAccentColor(themeColor?: string | null, slug?: string | null): string {
  const normalized = normalizeHex(themeColor);
  if (normalized) return normalized;
  if (slug) return FALLBACK_BRAND_COLORS[hashString(slug) % FALLBACK_BRAND_COLORS.length];
  return "#1e293b";
}

export function resolveBrandPinColor(themeColor?: string | null, slug?: string | null): string {
  const accent = resolveBrandAccentColor(themeColor, slug);
  let [red, green, blue] = hexToRgb(accent);
  for (let index = 0; index < 24 && relativeLuminance(red, green, blue) > 0.24; index += 1) {
    red *= 0.88;
    green *= 0.88;
    blue *= 0.88;
  }
  return toHex(red, green, blue);
}
