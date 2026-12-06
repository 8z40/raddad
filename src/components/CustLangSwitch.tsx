import Link from "next/link";
import { DICT, type Lang } from "@/lib/i18n";

/** Shown on customer pages when the shop offers both languages. Plain link, keeps the page bookmarkable. */
export default function CustLangSwitch({ path, lang }: { path: string; lang: Lang }) {
  const other: Lang = lang === "ar" ? "en" : "ar";
  return (
    <Link className="langswitch corner pill-link" href={`${path}?l=${other}`} lang={other} hrefLang={other}>
      {DICT[lang].switchTo}
    </Link>
  );
}
