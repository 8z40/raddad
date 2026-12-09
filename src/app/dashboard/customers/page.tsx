import Link from "next/link";
import { requireMerchant } from "@/lib/auth";
import { db } from "@/lib/db";
import { DICT, custLang, fmtDateIn, waLink, type Lang } from "@/lib/i18n";
import { latinDigits } from "@/lib/util";
import { getT, titleOf } from "@/lib/lang";
import { baseUrl } from "@/lib/url";
import CopyLink from "@/components/CopyLink";

export const generateMetadata = () => titleOf("customers");

const SORTS = {
  recent: { lastStampAt: "desc" as const },
  visits: { totalVisits: "desc" as const },
  new: { createdAt: "desc" as const },
};

export default async function Customers({ searchParams }: PageProps<"/dashboard/customers">) {
  const m = await requireMerchant();
  const { lang, t } = await getT();
  const c = t.customers;
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 40) : "";
  const sortKey = (typeof sp.sort === "string" && Object.hasOwn(SORTS, sp.sort) ? sp.sort : "recent") as keyof typeof SORTS;
  const required = m.program?.visitsRequired ?? 8;
  const base = await baseUrl();
  const cardLang = m.program?.cardLang ?? "ar";
  // The message goes in the customer's language: the shop's, or for "both" the one they signed up in.
  const waFor = (c: { token: string; customer: { name: string; phone: string; consentVersion: string } }) => {
    const signedUpIn = c.customer.consentVersion.endsWith("-en") ? "en" : "ar";
    const l: Lang = custLang(cardLang, signedUpIn);
    const link = `${base}/c/${c.token}${cardLang === "both" ? `?l=${l}` : ""}`;
    const first = c.customer.name.split(/\s+/)[0];
    return waLink(DICT[l].cust.waCard(first, m.shopName, link), c.customer.phone);
  };

  const cards = await db.card.findMany({
    where: {
      merchantId: m.id,
      ...(q ? { customer: { OR: [{ name: { contains: q, mode: "insensitive" } }, { phone: { contains: latinDigits(q).replace(/\D/g, "") || q } }] } } : {}),
    },
    include: { customer: true },
    orderBy: SORTS[sortKey],
    take: 200,
  });

  return (
    <>
      <div className="head">
        <div><h1>{c.title}</h1><p className="small mute">{c.lostHint}</p><p className="mute">{c.count(cards.length, !!q)}{cards.length === 200 ? c.first200 : ""}</p></div>
      </div>
      <form className="panel" style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "end", padding: 14 }}>
        <label style={{ flex: "1 1 220px" }}>{c.search}<input name="q" dir="auto" defaultValue={q} placeholder={c.searchPh} /></label>
        <input type="hidden" name="sort" value={sortKey} />
        <div style={{ flex: "0 1 auto" }}>
          <span className="seg-label">{c.sort}</span>
          <nav className="seg" aria-label={c.sort}>
            {(Object.keys(SORTS) as (keyof typeof SORTS)[]).map((k) => (
              <Link key={k} href={{ query: { ...(q ? { q } : {}), sort: k } }} aria-current={k === sortKey ? "true" : undefined} scroll={false}>{c.sorts[k]}</Link>
            ))}
          </nav>
        </div>
        <button className="btn dark" type="submit">{c.show}</button>
      </form>

      {cards.length === 0 ? (
        <div className="panel empty">
          <p>{q ? c.noMatch : c.none}</p>
          {!q && <Link className="btn dark" href="/dashboard/poster">{t.common.printPoster}</Link>}
        </div>
      ) : (
        <div className="panel scroll" style={{ padding: 8 }}>
          <table role="table" className="tbl stack" data-flip>
            <thead role="rowgroup"><tr role="row"><th role="columnheader">{c.colName}</th><th role="columnheader">{c.colPhone}</th><th role="columnheader" className="num">{c.colStamps}</th><th role="columnheader" className="num">{c.colVisits}</th><th role="columnheader" className="num">{c.colRedeemed}</th><th role="columnheader">{c.colLast}</th><th role="columnheader"></th></tr></thead>
            <tbody role="rowgroup">
              {cards.map((card) => (
                <tr role="row" key={card.id} data-k={card.id}>
                  <td role="cell" className="lead-cell">{card.customer.name} {card.stamps >= required && <span className="pill ok">{c.ready}</span>}</td>
                  <td role="cell" className="num" dir="ltr" data-label={c.colPhone}>{card.customer.phone}</td>
                  <td role="cell" className="num" data-label={c.colStamps}>{card.stamps}/{required}</td>
                  <td role="cell" className="num" data-label={c.colVisits}>{card.totalVisits}</td>
                  <td role="cell" className="num" data-label={c.colRedeemed}>{card.rewardsRedeemed}</td>
                  <td role="cell" className="num" data-label={c.colLast}>{card.lastStampAt ? fmtDateIn(card.lastStampAt, lang) : c.never}</td>
                  <td role="cell" className="acts" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    <Link className="btn dark" href={`/dashboard/scan?c=${encodeURIComponent(card.token)}`}>{c.openScan}</Link>
                    <a className="btn wa" href={waFor(card)} target="_blank" rel="noopener noreferrer" title={c.whatsappTitle(card.customer.name)}>{c.whatsapp}</a>
                    <CopyLink url={`${base}/c/${card.token}`} label={t.common.copyCardLink} done={t.common.copied} prompt={t.common.copyPrompt} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
