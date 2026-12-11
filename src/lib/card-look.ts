// The choices for how a loyalty card looks (stored on Program, drawn by components/LoyaltyCard.tsx).
export const CARD_STYLES = ["classic", "luxe", "minimal", "bold"] as const;
export const CARD_PATTERNS = ["none", "dots", "lines", "omani", "waves"] as const;
export const STAMP_SHAPES = ["circle", "square"] as const;
// "naskh" was removed (2026-12-12): a shop that still has it stored falls back to "modern".
export const CARD_FONTS = ["modern", "kufi"] as const;

/** The CSS font stack of each card font, also used to show each choice in its own face. */
export const FONT_FAMILY: Record<(typeof CARD_FONTS)[number], string> = {
  modern: "var(--font-ar), sans-serif",
  kufi: "var(--font-kufi), var(--font-ar), sans-serif",
};

export type CardLook = {
  style: (typeof CARD_STYLES)[number];
  pattern: (typeof CARD_PATTERNS)[number];
  shape: (typeof STAMP_SHAPES)[number];
  font: (typeof CARD_FONTS)[number];
};

export const DEFAULT_LOOK: CardLook = { style: "classic", pattern: "dots", shape: "circle", font: "modern" };

const oneOf = <T extends readonly string[]>(list: T, v: unknown, fallback: T[number]): T[number] =>
  typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T[number]) : fallback;

/** A stored or posted look, with anything unknown replaced by the default. */
export function lookOf(p: { cardStyle?: unknown; pattern?: unknown; stampShape?: unknown; cardFont?: unknown } | null | undefined): CardLook {
  return {
    style: oneOf(CARD_STYLES, p?.cardStyle, DEFAULT_LOOK.style),
    pattern: oneOf(CARD_PATTERNS, p?.pattern, DEFAULT_LOOK.pattern),
    shape: oneOf(STAMP_SHAPES, p?.stampShape, DEFAULT_LOOK.shape),
    font: oneOf(CARD_FONTS, p?.cardFont, DEFAULT_LOOK.font),
  };
}
