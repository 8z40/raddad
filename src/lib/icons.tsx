// Stamp icons a shop can choose. Shared by server and client components.
// One fine-line family (2026-12-12): the same 1.6 stroke, round ends, each drawing centred in the
// 24px box with the same visual weight, no stray marks. currentColor, so each takes the stamp's colour.
// The keys are stored per shop: rename none.
const L = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export const STAMP_ICONS = {
  star: {
    label: "نجمة",
    el: <path {...L} d="M12 3.2l2.29 6.04 6.46.32-5.04 4.05 1.7 6.23L12 16.3l-5.41 3.54 1.7-6.23-5.04-4.05 6.46-.32z" />,
  },
  scissors: {
    label: "مقص",
    el: (
      <g {...L}>
        <circle cx="6.8" cy="17.6" r="2.7" />
        <circle cx="17.2" cy="17.6" r="2.7" />
        <path d="M8.7 15.6 17.6 3.6M15.3 15.6 6.4 3.6" />
      </g>
    ),
  },
  cup: {
    label: "فنجان",
    el: (
      <g {...L}>
        <path d="M4.8 9.6h11v3.6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z" />
        <path d="M15.8 11h1.4a2.3 2.3 0 0 1 0 4.6h-1.9" />
        <path d="M4 21h13.6" />
        <path d="M8.6 3.4c-.8 1 .8 1.9 0 3M12 3.4c-.8 1 .8 1.9 0 3" />
      </g>
    ),
  },
  bread: {
    label: "خبزة",
    el: (
      <g {...L}>
        <path d="M4 18.2v-5.4C4 8.9 7.6 6.4 12 6.4s8 2.5 8 6.4v5.4a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z" />
        <path d="M8.4 10.2 7.4 13M12.5 10l-1 2.8M16.6 10.2l-1 2.8" />
      </g>
    ),
  },
  perfume: {
    label: "عطر",
    el: (
      <g {...L}>
        <rect x="5.4" y="10.4" width="13.2" height="10.4" rx="2.6" />
        <path d="M10 10.4V7.8h4v2.6" />
        <rect x="9" y="3.4" width="6" height="4.4" rx="1.2" />
      </g>
    ),
  },
  plate: {
    label: "صحن",
    el: (
      <g {...L}>
        <circle cx="12" cy="12" r="5.4" />
        <circle cx="12" cy="12" r="2.8" />
        <path d="M3 4.2v4a1.5 1.5 0 0 0 3 0v-4M4.5 4.2v15.6" />
        <path d="M21 19.8V4.2c-1.6.9-2.4 2.9-2.4 5.6v3.4H21" />
      </g>
    ),
  },
  car: {
    label: "سيارة",
    el: (
      <g {...L}>
        <path d="M5.3 16.6H3.4v-3.1a1.8 1.8 0 0 1 1.4-1.8l1.7-.4 2.2-3.2a1.8 1.8 0 0 1 1.5-.8h4.2a1.8 1.8 0 0 1 1.4.7l2.5 3.3 1.5.4a1.8 1.8 0 0 1 1.4 1.8v3.1h-1.9M9.7 16.6h4.6" />
        <circle cx="7.5" cy="16.6" r="2" />
        <circle cx="16.5" cy="16.6" r="2" />
        <path d="M6.8 11.3h11.1M12.4 7.4v3.9" />
      </g>
    ),
  },
  heart: {
    label: "قلب",
    el: <path {...L} d="M12 20s-7.6-4.6-7.6-10.3A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.6 2.7C19.6 15.4 12 20 12 20z" />,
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
      <g {...L}>
        <rect x="3.6" y="8.4" width="16.8" height="4" rx="1" />
        <path d="M5.2 12.4v7.4a1 1 0 0 0 1 1h11.6a1 1 0 0 0 1-1v-7.4M12 8.4v12.4" />
        <path d="M12 8.4C10.6 5 7 4.7 7 6.7S9.8 8.4 12 8.4zM12 8.4c1.4-3.4 5-3.7 5-1.7s-2.8 1.7-5 1.7z" />
      </g>
    </svg>
  );
}
