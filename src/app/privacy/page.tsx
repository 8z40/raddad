import Link from "next/link";
import type { Metadata } from "next";
import { DICT, isLang } from "@/lib/i18n";

export async function generateMetadata({ searchParams }: PageProps<"/privacy">): Promise<Metadata> {
  const { l } = await searchParams;
  const t = DICT[isLang(l) ? l : "ar"];
  return { title: { absolute: `${t.cust.privacyTitle} · ${t.brand}` } };
}

// Short in-app summary. The full policy is the reviewed version published on the main site.
export default async function Privacy({ searchParams }: PageProps<"/privacy">) {
  const { l } = await searchParams;
  const lang = isLang(l) ? l : "ar";
  const t = DICT[lang];
  const v = t.cust.privacy;
  const other = lang === "ar" ? "en" : "ar";
  return (
    <main lang={lang} dir={t.dir} style={{ maxWidth: 760, margin: "0 auto", padding: "32px 16px 64px", display: "grid", gap: 18 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <Link className="brand" href="/"><i aria-hidden="true">{t.brandMark}</i>{t.brand}</Link>
        <Link href={`/privacy?l=${other}`} lang={other} hrefLang={other}>{t.switchTo}</Link>
      </div>
      <h1>{v.h}</h1>
      <p className="alert bad">{v.draft}</p>
      <section className="panel" style={{ display: "grid", gap: 10 }}>
        <h2>{v.whoH}</h2>
        <p>{v.who}</p>
      </section>
      <section className="panel" style={{ display: "grid", gap: 10 }}>
        <h2>{v.whatH}</h2>
        <ul>{v.what.map((x) => <li key={x}>{x}</li>)}</ul>
        <p>{v.noSell}</p>
      </section>
      <section className="panel" style={{ display: "grid", gap: 10 }}>
        <h2>{v.rightsH}</h2>
        <p>{v.rightsA}</p>
        <ul>{v.rights.map((x) => <li key={x}>{x}</li>)}</ul>
        <p>{v.other}</p>
        <p>{v.complain}</p>
      </section>
      <section className="panel" style={{ display: "grid", gap: 10 }}>
        <h2>{v.keepH}</h2>
        <p>{v.keep}</p>
        <p>{v.where}</p>
      </section>
    </main>
  );
}
