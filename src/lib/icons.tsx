// Stamp icons a shop can choose. Shared by server and client components.
const P = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export const STAMP_ICONS = {
  star: { label: "نجمة", el: <path {...P} d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" /> },
  scissors: { label: "مقص", el: <g {...P}><circle cx="6" cy="18" r="3" /><circle cx="18" cy="18" r="3" /><path d="M8 16 19 3M16 16 5 3" /></g> },
  cup: { label: "فنجان", el: <g {...P}><path d="M4 9h13v5a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6z" /><path d="M17 11h1.5a2.5 2.5 0 0 1 0 5H17M8 2c-1 1.5 1 2.5 0 4M12 2c-1 1.5 1 2.5 0 4" /></g> },
  bread: { label: "خبزة", el: <g {...P}><path d="M3 12c0-4 4-6 9-6s9 2 9 6c0 1.5-1 2-2 2v5H5v-5c-1 0-2-.5-2-2z" /><path d="M9 9.5 8 12M13 9.5l-1 2.5M17 9.5 16 12" /></g> },
  perfume: { label: "عطر", el: <g {...P}><rect x="5" y="9" width="14" height="12" rx="3" /><path d="M9 9V6h6v3M10 3h4" /></g> },
  plate: { label: "صحن", el: <g {...P}><circle cx="12" cy="13" r="8" /><circle cx="12" cy="13" r="4" /><path d="M12 2v3" /></g> },
  car: { label: "سيارة", el: <g {...P}><path d="M3 16v-4l2-5h14l2 5v4zM3 16v3h3v-3M18 16v3h3v-3" /><circle cx="7.5" cy="13" r="1" /><circle cx="16.5" cy="13" r="1" /></g> },
  heart: { label: "قلب", el: <path {...P} d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z" /> },
} as const;

export type StampIcon = keyof typeof STAMP_ICONS;

export function Icon({ name, size = 22 }: { name: string; size?: number }) {
  const i = STAMP_ICONS[name as StampIcon] ?? STAMP_ICONS.star;
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">{i.el}</svg>;
}

export function GiftIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <g {...P}><rect x="3" y="8" width="18" height="5" rx="1" /><path d="M5 13v8h14v-8M12 8v13M12 8c-2-4-6-4-6-1.5S12 8 12 8zM12 8c2-4 6-4 6-1.5S12 8 12 8z" /></g>
    </svg>
  );
}
