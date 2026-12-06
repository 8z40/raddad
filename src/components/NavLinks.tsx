"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { DICT, type Lang } from "@/lib/i18n";

const LINKS = [
  ["/dashboard", "home"],
  ["/dashboard/customers", "customers"],
  ["/dashboard/card", "card"],
  ["/dashboard/poster", "poster"],
  ["/dashboard/staff", "staff"],
  ["/dashboard/billing", "billing"],
  ["/dashboard/settings", "settings"],
] as const;

export default function NavLinks({ role, lang }: { role: "owner" | "staff"; lang: Lang }) {
  const path = usePathname();
  const t = DICT[lang].nav;
  return (
    <nav aria-label={t.label}>
      {role === "owner" && LINKS.map(([href, key]) => (
        <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>{t[key]}</Link>
      ))}
      <Link className="scanlink" href="/dashboard/scan" aria-current={path === "/dashboard/scan" ? "page" : undefined}>{t.scan}</Link>
    </nav>
  );
}
