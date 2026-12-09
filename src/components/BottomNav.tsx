"use client";
// Owner's tab bar on phones (CSS shows it under 820px only): the four things used every day, with
// "scan" in the middle, and "more" opening the rest. Staff keep their single scan screen.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { DICT, type Lang } from "@/lib/i18n";

const P = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const ICONS: Record<string, React.ReactNode> = {
  home: <path {...P} d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z" />,
  customers: <g {...P}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5" /><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c2 .7 3.2 2.4 3.5 5.2" /></g>,
  scan: <g {...P}><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3" /><path d="M7 12h10" /></g>,
  card: <g {...P}><rect x="3" y="5.5" width="18" height="13" rx="2.5" /><circle cx="8.5" cy="12" r="1.6" /><circle cx="13" cy="12" r="1.6" /><circle cx="17.5" cy="12" r="1.6" /></g>,
  more: <g {...P}><circle cx="5.5" cy="12" r="1.3" /><circle cx="12" cy="12" r="1.3" /><circle cx="18.5" cy="12" r="1.3" /></g>,
};
const MORE = [
  ["/dashboard/poster", "poster"],
  ["/dashboard/staff", "staff"],
  ["/dashboard/billing", "billing"],
  ["/dashboard/settings", "settings"],
] as const;

export default function BottomNav({ lang }: { lang: Lang }) {
  const path = usePathname();
  const t = DICT[lang].nav;
  const [open, setOpen] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);
  const moreBtn = useRef<HTMLButtonElement>(null);

  useEffect(() => setOpen(false), [path]); // close after navigating
  useEffect(() => {
    if (!open) return;
    sheet.current?.querySelector("a")?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); moreBtn.current?.focus(); } };
    const away = (e: PointerEvent) => {
      if (!sheet.current?.contains(e.target as Node) && !moreBtn.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", key);
    document.addEventListener("pointerdown", away);
    return () => { document.removeEventListener("keydown", key); document.removeEventListener("pointerdown", away); };
  }, [open]);

  const tab = (href: string, key: string, label: string, extra = "") => (
    <Link href={href} className={`tab${extra}`} aria-current={path === href ? "page" : undefined}>
      <svg viewBox="0 0 24 24" aria-hidden="true">{ICONS[key]}</svg><span>{label}</span>
    </Link>
  );
  const inMore = MORE.some(([h]) => h === path);

  return (
    <nav className="tabbar" aria-label={t.label}>
      {tab("/dashboard", "home", t.home)}
      {tab("/dashboard/customers", "customers", t.customers)}
      {tab("/dashboard/scan", "scan", t.tabScan, " scan")}
      {tab("/dashboard/card", "card", t.tabCard)}
      <button ref={moreBtn} type="button" className={`tab${inMore ? " on" : ""}`} aria-expanded={open} aria-controls="tab-more"
        onClick={() => setOpen((o) => !o)}>
        <svg viewBox="0 0 24 24" aria-hidden="true">{ICONS.more}</svg><span>{t.more}</span>
      </button>
      {open && (
        <div className="tabsheet" id="tab-more" ref={sheet}>
          {MORE.map(([href, key]) => (
            <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>{t[key]}</Link>
          ))}
        </div>
      )}
    </nav>
  );
}
