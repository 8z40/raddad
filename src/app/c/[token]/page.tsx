import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { cache } from "react";
import { db } from "@/lib/db";
import { baseUrl, qrSvg } from "@/lib/url";
import { wallet } from "@/lib/wallet";
import { DICT, custLang, pick } from "@/lib/i18n";
import LoyaltyCard from "@/components/LoyaltyCard";
import { logoPath } from "@/lib/logo";
import { lookOf } from "@/lib/card-look";
import CustLangSwitch from "@/components/CustLangSwitch";
import { deleteMyCard, setMarketing } from "@/lib/actions";

const loadCard = cache((token: string) =>
  db.card.findUnique({ where: { token }, include: { customer: true, merchant: { include: { program: true } } } }));

export async function generateMetadata({ params, searchParams }: PageProps<"/c/[token]">): Promise<Metadata> {
  const card = await loadCard((await params).token);
  const t = DICT[custLang(card?.merchant.program?.cardLang ?? "ar", (await searchParams).l)];
  return { title: { absolute: `${t.cust.cardTitle} · ${t.brand}` }, robots: { index: false } };
}

export default async function CardView({ params, searchParams }: PageProps<"/c/[token]">) {
  const { token } = await params;
  const sp = await searchParams;
  const card = await loadCard(token);
  if (!card || !card.merchant.program) notFound();
  const p = card.merchant.program;
  const lang = custLang(p.cardLang, sp.l);
  const t = DICT[lang];
  const c = t.cust;
  // The QR is the bare card URL: the scanner only needs the token, whatever the language.
  const url = `${await baseUrl()}/c/${card.token}`;
  const svg = await qrSvg(url);
  const ready = card.stamps >= p.visitsRequired;
  const left = p.visitsRequired - card.stamps;
  const firstName = card.customer.name.split(/\s+/)[0];
  const err = pick(c.errors, sp.e);

  return (
    <main lang={lang} dir={t.dir} className="auth" style={{ background: p.color }}>
      {p.cardLang === "both" && <CustLangSwitch path={`/c/${card.token}`} lang={lang} />}
      <div className="box" style={{ justifyItems: "center", textAlign: "center" }}>
        {sp.new && <p className="alert ok" style={{ width: "100%" }}>{c.welcome(firstName)}</p>}
        <LoyaltyCard lang={lang} logoUrl={logoPath(card.merchant)} shopName={card.merchant.shopName} subtitle={firstName} color={p.color} accent={p.accent}
          icon={p.stampIcon} required={p.visitsRequired} stamps={card.stamps} reward={p.reward} qrSvg={svg} look={lookOf(p)} />
        <h1 style={{ fontSize: 24 }}>{ready ? c.ready(p.reward) : c.left(left)}</h1>
        <p className="mute small">{ready ? c.readyHint : c.scanHint}</p>
        {/* the same 8-character member code as in Google Wallet: staff can type it when the QR won't scan */}
        <p className="small" style={{ margin: 0 }}>
          {c.memberCode} <b dir="ltr" style={{ fontFamily: "ui-monospace, monospace", fontSize: 17, letterSpacing: ".08em" }}>{card.token.slice(0, 8)}</b>
        </p>

        <div style={{ display: "grid", gap: 10, width: "100%" }}>
          {wallet.apple
            ? <a className="btn dark block" href={`/api/wallet/apple/${card.token}`}>{c.addApple}</a>
            : <button className="btn dark block" disabled>Apple Wallet {c.soon}</button>}
          {wallet.google
            ? <a className="btn dark block" href={`/api/wallet/google/${card.token}`}>{c.addGoogle}</a>
            : <button className="btn dark block" disabled>Google Wallet {c.soon}</button>}
        </div>
        <p className="small mute">{c.walletWait}</p>

        <details className="panel" style={{ width: "100%", textAlign: "start", padding: 14 }} open={Boolean(sp.e || sp.pref)}>
          <summary style={{ cursor: "pointer", fontWeight: 600 }}>{c.myData}</summary>
          <div style={{ display: "grid", gap: 12, marginTop: 12 }}>
            {sp.pref && <p className="alert ok">{c.prefSaved}</p>}
            <form action={setMarketing} style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
              <input type="hidden" name="token" value={card.token} />
              <input type="hidden" name="l" value={lang} />
              <input type="hidden" name="on" value={card.customer.marketingOptIn ? "0" : "1"} />
              <span className="small" style={{ flex: 1 }}>{c.offers} {card.customer.marketingOptIn ? c.on : c.off}</span>
              <button className="btn ghost" type="submit" style={{ minHeight: 40 }}>{card.customer.marketingOptIn ? c.turnOff : c.turnOn}</button>
            </form>
            <form action={deleteMyCard} style={{ display: "grid", gap: 8 }}>
              <input type="hidden" name="token" value={card.token} />
              <input type="hidden" name="l" value={lang} />
              {err && <p className="alert bad" role="alert">{err}</p>}
              <label className="check small"><input type="checkbox" name="confirm" />
                <span>{c.deleteConfirm}</span></label>
              <button className="btn ghost" type="submit" style={{ color: "var(--bad)", minHeight: 40 }}>{c.deleteBtn}</button>
            </form>
            <p className="small mute"><a href={`/privacy?l=${lang}`}>{c.consentLink}</a></p>
          </div>
        </details>
      </div>
    </main>
  );
}
