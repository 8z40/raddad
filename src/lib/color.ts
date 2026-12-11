/** WCAG relative luminance of a #rrggbb colour (0 = black, 1 = white); null if it isn't one. */
export function luminance(hex: string): number | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  const lin = (c: number) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
}

/** True for a light colour, where white text would be under 4.5:1. */
export const isLight = (hex: string) => (luminance(hex) ?? 0) > 0.18;

/** A brand colour that stands out on a white page with white text on it: the accent if it is dark
 *  enough, else the card colour, else the Raddad olive. */
export function buttonColour(accent: string, cardColour: string) {
  if (luminance(accent) !== null && !isLight(accent)) return accent;
  if (luminance(cardColour) !== null && !isLight(cardColour)) return cardColour;
  return "#2F3B22";
}
