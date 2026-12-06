import type { Metadata } from "next";
import { DICT, isLang } from "@/lib/i18n";

export async function generateMetadata({ searchParams }: PageProps<"/deleted">): Promise<Metadata> {
  const { l } = await searchParams;
  const t = DICT[isLang(l) ? l : "ar"];
  return { title: { absolute: `${t.cust.deletedTitle} · ${t.brand}` } };
}

export default async function Deleted({ searchParams }: PageProps<"/deleted">) {
  const { l } = await searchParams;
  const lang = isLang(l) ? l : "ar";
  const t = DICT[lang];
  return (
    <main lang={lang} dir={t.dir} className="auth">
      <div className="box" style={{ textAlign: "center" }}>
        <h1>{t.cust.deletedH}</h1>
        <p className="mute">{t.cust.deletedP}</p>
      </div>
    </main>
  );
}
