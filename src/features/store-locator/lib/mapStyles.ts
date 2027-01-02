export const MAP_STYLES = {
  light:
    (import.meta.env.VITE_MAP_STYLE_URL as string | undefined) ||
    "https://tiles.openfreemap.org/styles/positron",
  dark:
    (import.meta.env.VITE_MAP_DARK_STYLE_URL as string | undefined) ||
    "https://tiles.openfreemap.org/styles/dark",
};
