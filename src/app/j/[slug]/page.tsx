import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { cache } from "react";
import { db } from "@/lib/db";
import { joinCard } from "@/lib/actions";
import { DICT, custLang, pick } from "@/lib/i18n";
import LoyaltyCard from "@/components/LoyaltyCard";
import { logoPath } from "@/lib/logo";
import { lookOf } from "@/lib/card-look";
import CustLangSwitch from "@/components/CustLangSwitch";
import { accessOf, isOpen } from "@/lib/billing";
import { buttonColour } from "@/lib/color";

// Next hands dynamic segments over still percent-encoded, so a shop named in Arabic (slug "فالكون-ed59d7")
// arrives as "%D9%81...". Decode once; a malformed escape stays as it is and simply finds no shop.
const decodeSlug = (raw: string) => { try { return decodeURIComponent(raw); } catch { return raw; } };
const loadShop = cache((slug: string) => db.merchant.findUnique({ where: { slug }, include: { program: true } }));

export async function generateMetadata({ params, searchParams }: PageProps<"/j/[slug]">): Promise<Metadata> {
  const shop = await loadShop(decodeSlug((await params).slug));
  const t = DICT[custLang(shop?.program?.cardLang ?? "ar", (await searchParams).l)];
  return { title: { absolute: `${t.cust.joinTitle} · ${t.brand}` } };
}

export default async function Join({ params, searchParams }: PageProps<"/j/[slug]">) {
  const slug = decodeSlug((await params).slug);
  const { e, l } = await searchParams;
  const shop = await loadShop(slug);
  if (!shop || !shop.program) notFound();
  const p = shop.program;
  const lang = custLang(p.cardLang, l);
  const t = DICT[lang];
  const c = t.cust;
  const err = pick(c.errors, e);
  const brand = buttonColour(p.accent, p.color); // checkboxes and the button: readable on the white page

  // Shop's subscription ended: no new sign-ups (existing cards keep working as pages).
  if (!isOpen(accessOf(shop))) {
    return (
      <main lang={lang} dir={t.dir} className="auth" style={{ background: p.color }}>
        <div className="box" style={{ textAlign: "center" }}>
          <h1>{c.cardOf(shop.shopName)}</h1>
          <p className="mute">{c.errors.paused}</p>
        </div>
      </main>
    );
  }

  return (
    <main lang={lang} dir={t.dir} className="auth" style={{ background: p.color }}>
      {p.cardLang === "both" && <CustLangSwitch path={`/j/${slug}`} lang={lang} />}
      <form className="box form join" action={joinCard} style={{ ["--brand" as string]: brand }}>
        <input type="hidden" name="slug" value={slug} />
        <input type="hidden" name="l" value={lang} />
        <div style={{ display: "grid", justifyItems: "center" }}>
          <LoyaltyCard lang={lang} logoUrl={logoPath(shop)} shopName={shop.shopName} color={p.color} accent={p.accent} icon={p.stampIcon}
            required={p.visitsRequired} stamps={0} reward={p.reward} look={lookOf(p)} />
        </div>
        <div className="join-head">
          <h1>{c.cardOf(shop.shopName)}</h1>
          <p className="mute">{c.howItWorks(p.visitsRequired, p.reward)}</p>
        </div>
        {err && <p className="alert bad" role="alert">{err}</p>}
        <label>{c.yourName}<input name="name" dir="auto" required maxLength={60} autoComplete="given-name" /></label>
        <label>{c.yourPhone}<input name="phone" required inputMode="tel" placeholder="9xxxxxxx" autoComplete="tel" dir="ltr" /></label>
        {p.terms && <p className="small panel" style={{ padding: 12 }}><b>{c.terms}</b> <span dir="auto">{p.terms}</span></p>}
        <div className="join-checks">
          <label className="check"><input type="checkbox" name="consent" required />
            <span>{c.consentA(shop.shopName)}<a href={`/privacy?l=${lang}`} target="_blank">{c.consentLink}</a>{c.consentB}</span></label>
          <label className="check"><input type="checkbox" name="marketing" />
            <span>{c.marketing}</span></label>
        </div>
        <button className="btn block big join-btn" type="submit">{c.join}</button>
        <p className="join-foot">{c.noApp}</p>
      </form>
    </main>
  );
}
