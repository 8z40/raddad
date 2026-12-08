// Stamp icons a shop can choose. Shared by server and client components.
// Two-tone: a soft fill (F) under crisp lines (L), both in currentColor, so each icon takes the stamp's colour.
const L = { fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const F = { fill: "currentColor", opacity: 0.22 } as const;
const S = { fill: "currentColor" } as const; // solid details

export const STAMP_ICONS = {
  star: {
    label: "نجمة",
    el: (
      <g>
        <path {...F} d="M12 2.8l2.75 5.6 6.15.9-4.45 4.35 1.05 6.12L12 16.88l-5.5 2.89 1.05-6.12L3.1 9.3l6.15-.9z" />
        <path {...L} d="M12 2.8l2.75 5.6 6.15.9-4.45 4.35 1.05 6.12L12 16.88l-5.5 2.89 1.05-6.12L3.1 9.3l6.15-.9z" />
        <path {...L} d="M19.5 17.5v3M18 19h3" strokeWidth={1.4} />
      </g>
    ),
  },
  scissors: {
    label: "مقص",
    el: (
      <g>
        <circle {...F} cx="6.5" cy="17.5" r="3.2" />
        <circle {...F} cx="17.5" cy="17.5" r="3.2" />
        <circle {...L} cx="6.5" cy="17.5" r="3.2" />
        <circle {...L} cx="17.5" cy="17.5" r="3.2" />
        <path {...L} d="M8.6 15.1 18.5 3.2M15.4 15.1 5.5 3.2" />
        <circle {...S} cx="12" cy="11" r="1.1" />
      </g>
    ),
  },
  cup: {
    label: "فنجان",
    el: (
      <g>
        <path {...F} d="M4.5 9.5h12v4.2a5.3 5.3 0 0 1-5.3 5.3H9.8a5.3 5.3 0 0 1-5.3-5.3z" />
        <path {...L} d="M4.5 9.5h12v4.2a5.3 5.3 0 0 1-5.3 5.3H9.8a5.3 5.3 0 0 1-5.3-5.3z" />
        <path {...L} d="M16.5 11h1.6a2.4 2.4 0 0 1 0 4.8h-2" />
        <path {...L} d="M3 21.2h15" />
        <path {...L} d="M8.3 2.8c-.9 1.3.9 2.2 0 3.6M12.3 2.8c-.9 1.3.9 2.2 0 3.6" strokeWidth={1.4} />
      </g>
    ),
  },
  bread: {
    label: "خبزة",
    el: (
      <g>
        <path {...F} d="M2.8 13.2C2.8 8.6 7 6 12 6s9.2 2.6 9.2 7.2c0 1.6-.9 2.5-2.2 2.7V19a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-3.1c-1.3-.2-2.2-1.1-2.2-2.7z" />
        <path {...L} d="M2.8 13.2C2.8 8.6 7 6 12 6s9.2 2.6 9.2 7.2c0 1.6-.9 2.5-2.2 2.7V19a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-3.1c-1.3-.2-2.2-1.1-2.2-2.7z" />
        <path {...L} d="M8.6 9.4 7.4 12.6M12.6 9.2l-1.2 3.4M16.6 9.4l-1.2 3.2" />
      </g>
    ),
  },
  perfume: {
    label: "عطر",
    el: (
      <g>
        <rect {...F} x="5" y="9.5" width="14" height="11.5" rx="3.2" />
        <rect {...L} x="5" y="9.5" width="14" height="11.5" rx="3.2" />
        <rect {...S} x="9.2" y="5.6" width="5.6" height="3.9" rx="1" />
        <path {...L} d="M12 5.6V3.2h3" />
        <path {...L} d="M8.2 13v4.6" strokeWidth={1.4} opacity={0.7} />
      </g>
    ),
  },
  plate: {
    label: "صحن",
    el: (
      <g>
        <circle {...F} cx="12" cy="12.5" r="6.4" />
        <circle {...L} cx="12" cy="12.5" r="6.4" />
        <circle {...L} cx="12" cy="12.5" r="3.6" strokeWidth={1.3} />
        <path {...L} d="M2.6 4v5.2a1.5 1.5 0 0 0 1.5 1.5M5.6 4v5.2a1.5 1.5 0 0 1-1.5 1.5m0 0V21M4.1 4v4" />
        <path {...L} d="M20.4 21V4c-1.6.9-2.4 3-2.4 5.6V13h2.4" />
      </g>
    ),
  },
  car: {
    label: "سيارة",
    el: (
      <g>
        <path {...F} d="M2.8 16.5v-3.4c0-.9.6-1.7 1.5-1.9l2.3-.6 2.3-3.4c.4-.6 1-.9 1.7-.9h4.3c.7 0 1.3.3 1.7.9l2.5 3.4 1.6.4c.9.2 1.5 1 1.5 1.9v3.6z" />
        <path {...L} d="M2.8 16.5v-3.4c0-.9.6-1.7 1.5-1.9l2.3-.6 2.3-3.4c.4-.6 1-.9 1.7-.9h4.3c.7 0 1.3.3 1.7.9l2.5 3.4 1.6.4c.9.2 1.5 1 1.5 1.9v3.6h-1.6M5.4 16.5h1.1M10.4 16.5h3.2" />
        <path {...L} d="M7 10.6h11.1M12.2 7v3.6" strokeWidth={1.3} />
        <circle {...S} cx="8.5" cy="16.8" r="2.1" />
        <circle {...S} cx="15.6" cy="16.8" r="2.1" />
      </g>
    ),
  },
  heart: {
    label: "قلب",
    el: (
      <g>
        <path {...F} d="M12 20.3s-8.2-4.9-8.2-11a4.6 4.6 0 0 1 8.2-2.9 4.6 4.6 0 0 1 8.2 2.9c0 6.1-8.2 11-8.2 11z" />
        <path {...L} d="M12 20.3s-8.2-4.9-8.2-11a4.6 4.6 0 0 1 8.2-2.9 4.6 4.6 0 0 1 8.2 2.9c0 6.1-8.2 11-8.2 11z" />
        <path {...L} d="M7 8.4a2.2 2.2 0 0 1 1.8-1.5" strokeWidth={1.4} />
      </g>
    ),
  },
} as const;

export type StampIcon = keyof typeof STAMP_ICONS;

export function Icon({ name, size = 22 }: { name: string; size?: number }) {
  const i = STAMP_ICONS[name as StampIcon] ?? STAMP_ICONS.star;
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">{i.el}</svg>;
}

export function GiftIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <g>
        <rect {...F} x="4" y="12" width="16" height="9" rx="1.2" />
        <rect {...L} x="3" y="8" width="18" height="4.2" rx="1.2" />
        <path {...L} d="M4.8 12.2V20a1 1 0 0 0 1 1h12.4a1 1 0 0 0 1-1v-7.8M12 8v13" />
        <path {...L} d="M12 8C10.4 4.4 6.4 4 6.4 6.3S9.6 8 12 8zM12 8c1.6-3.6 5.6-4 5.6-1.7S14.4 8 12 8z" />
      </g>
    </svg>
  );
}
