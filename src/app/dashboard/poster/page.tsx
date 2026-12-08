import { requireMerchant } from "@/lib/auth";
import { getT, titleOf } from "@/lib/lang";
import { DICT } from "@/lib/i18n";
import { baseUrl, qrSvg } from "@/lib/url";
import PosterActions from "@/components/PosterActions";

export const generateMetadata = () => titleOf("poster");

export default async function Poster() {
  const m = await requireMerchant();
  const { t } = await getT();
  const p = m.program;
  const joinUrl = `${await baseUrl()}/j/${m.slug}`;
  const color = p?.color ?? "#2F3B22";
  const accent = p?.accent ?? "#D9A441";
  const svg = await qrSvg(joinUrl, color);
  const visits = p?.visitsRequired ?? 8;
  const reward = p?.reward ?? t.card.defaultReward;
  // The poster speaks the customers' language (the shop's card language), not the dashboard's.
  const cardLang = p?.cardLang ?? "ar";
  const main = cardLang === "en" ? "en" : "ar";
  const c = DICT[main].cust.poster;
  const second = cardLang === "both" ? DICT.en.cust.poster : null;

  return (
    <>
      <div className="head noprint">
        <div><h1>{t.poster.title}</h1><p className="mute">{t.poster.lead}</p></div>
        <PosterActions labels={t.poster} data={{
          lang: main, shopName: m.shopName, h1: c.h1, h2: c.h2, second: second ? `${second.h1} ${second.h2}` : null,
          deal: c.deal(visits, reward), foot: c.foot, secondFoot: second?.foot ?? null, url: joinUrl,
          color, accent, qrSvg: svg, fileName: `raddad-poster-${m.slug}.pdf`,
        }} />
      </div>

      <article lang={main} dir={DICT[main].dir} style={{ background: color, color: "#fff", borderRadius: 28, padding: "40px 32px", maxWidth: 520, width: "100%", margin: "0 auto",
        display: "grid", gap: 20, justifyItems: "center", textAlign: "center", printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }}>
        <p style={{ fontSize: 18, opacity: .9 }} dir="auto">{m.shopName}</p>
        <h2 style={{ fontSize: 34, lineHeight: 1.2 }}>{c.h1}<br />{c.h2}</h2>
        {second && <p lang="en" dir="ltr" style={{ fontSize: 20, fontWeight: 600, marginTop: -10, opacity: .9 }}>{second.h1} {second.h2}</p>}
        <div style={{ background: "#fff", borderRadius: 20, padding: 16, width: "min(300px,80%)" }} dangerouslySetInnerHTML={{ __html: svg }} />
        <p style={{ fontSize: 20, fontWeight: 700, background: accent, color: "#1d2414", padding: "8px 20px", borderRadius: 999 }}>
          {c.deal(visits, reward)}
        </p>
        <p style={{ fontSize: 14, opacity: .85 }}>{c.foot}</p>
        {second && <p lang="en" dir="ltr" style={{ fontSize: 13, opacity: .8, marginTop: -12 }}>{second.foot}</p>}
        <p style={{ fontSize: 13, opacity: .7 }} dir="ltr">{joinUrl}</p>
      </article>
    </>
  );
}
