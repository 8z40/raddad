import { requireMerchant } from "@/lib/auth";
import { db } from "@/lib/db";
import { startCheckout } from "@/lib/actions";
import { PLANS, WARN_DAYS, accessOf, dealUsed, omr, priceFor, type PlanKey } from "@/lib/billing";
import { fmtDateIn, waLink } from "@/lib/i18n";
import { SUPPORT_WHATSAPP } from "@/lib/support";
import { getT, titleOf } from "@/lib/lang";

export const generateMetadata = () => titleOf("billing");

const dateOnly = (d: Date, locale: string) =>
  new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "Asia/Muscat" }).format(d);

export default async function Billing({ searchParams }: PageProps<"/dashboard/billing">) {
  const m = await requireMerchant();
  const { lang, t } = await getT();
  const b = t.billing;
  const sp = await searchParams;
  const access = accessOf(m);
  // Payments cancelled by the platform (recorded by mistake) are not shown to the shop and count nowhere.
  const payments = await db.payment.findMany({ where: { merchantId: m.id, voidedAt: null }, orderBy: { createdAt: "desc" }, take: 24 });
  const yearlyDeal = !dealUsed("yearly", m, payments);
  // A shop on the monthly plan that hasn't had its first yearly discount: tell it, or it won't know.
  const nudge = yearlyDeal && m.plan === "monthly" && (access.state === "active" || access.state === "expired")
    ? PLANS.monthly.amountBaisa * 12 - PLANS.yearly.firstBaisa : 0;

  const status =
    access.state === "trial" ? <p className="alert ok">{b.trial(access.daysLeft)}</p>
    : access.state === "active" && access.daysLeft <= WARN_DAYS ? <p className="subbar" role="status" style={{ display: "block" }}>{b.ending(access.daysLeft, dateOnly(access.until, t.locale))}</p>
    : access.state === "active" ? <p className="alert ok">{b.active(dateOnly(access.until, t.locale))}</p>
    : access.state === "unpaid" ? <p className="alert ok" role="status">{b.unpaid}</p>
    : access.state === "suspended" ? <p className="alert bad" role="alert">{b.suspended}</p>
    : <p className="alert bad" role="alert">{b.expired}</p>;

  return (
    <>
      <div className="head">
        <div><h1>{b.title}</h1><p className="mute">{b.lead}</p></div>
      </div>
      {status}
      {sp.e === "soon" && (
        <section className="panel" role="status" style={{ borderColor: "var(--gold)", display: "grid", gap: 6 }}>
          <h2>{b.soonH}</h2>
          <p>{b.soon}</p>
        </section>
      )}
      {/* Online payment isn't live yet: the team activates subscriptions by bank transfer, so the way to reach them is always here. */}
      <section className="panel" style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", justifyContent: "space-between" }}>
        <p style={{ margin: 0 }}>{b.contact}</p>
        <a className="btn dark" href={waLink(b.contactMsg(m.shopName), SUPPORT_WHATSAPP)} target="_blank" rel="noopener noreferrer">
          {b.contactBtn} <span dir="ltr" style={{ whiteSpace: "nowrap" }}>{SUPPORT_WHATSAPP}</span>
        </a>
      </section>

      {nudge > 0 && (
        <p className="alert ok" role="status"><b>{b.switchYearly(omr(nudge))}</b> {b.switchHint(omr(PLANS.yearly.firstBaisa), omr(PLANS.yearly.amountBaisa))}</p>
      )}
      <section className="plans">
        {(Object.keys(PLANS) as PlanKey[]).map((k) => {
          const now = priceFor(k, dealUsed(k, m, payments)), regular = PLANS[k].amountBaisa;
          const deal = now < regular;
          return (
            <form key={k} action={startCheckout} className={`plan${k === "yearly" ? " best" : ""}${sp.plan === k ? " picked" : ""}`}>
              <input type="hidden" name="plan" value={k} />
              <div className="plan-h">
                <h2>{b[k]}</h2>
                {k === "yearly" ? <span className="plan-tag gold">{deal ? b.firstYear : b.yearlyNote}</span> : deal ? <span className="plan-tag">{b.firstMonth}</span> : null}
              </div>
              <p className="plan-sub">{k === "monthly" ? b.monthlySub : b.yearlySub}</p>
              <div className="plan-price">
                <p><b>{omr(now)}</b> <span>{b.omr}</span>{deal && <s>{omr(regular)}</s>}
                  <span className="per">{k === "monthly" ? (deal ? "" : b.perMonth.replace(/^.*?\//, "/")) : b.perYear.replace(/^.*?\//, "/")}</span></p>
                <p className="plan-note">{k === "yearly" ? `${b.perMonthEq((now / 12 / 1000).toFixed(2))}${deal ? ` · ${b.thenYear(omr(regular))}` : ""}` : deal ? b.thenPrice(omr(regular)) : " "}</p>
              </div>
              <ul className="plan-feat">{b.features.map((f) => <li key={f}>{f}</li>)}</ul>
              <button className={`btn block ${k === "yearly" ? "" : "dark"}`} type="submit">{b.pay}</button>
            </form>
          );
        })}
      </section>
      {access.state === "trial" && <p className="small mute">{b.addedNote}</p>}

      {payments.length > 0 && (
        <section className="panel scroll" style={{ padding: 8 }}>
          <h2 style={{ padding: "6px 10px" }}>{b.history}</h2>
          <table role="table" className="tbl stack">
            <thead role="rowgroup"><tr role="row"><th role="columnheader">{b.colDate}</th><th role="columnheader">{b.colPlan}</th><th role="columnheader" className="num">{b.colAmount}</th><th role="columnheader">{b.colMethod}</th><th role="columnheader">{b.colUntil}</th></tr></thead>
            <tbody role="rowgroup">
              {payments.map((p) => (
                <tr role="row" key={p.id}>
                  <td role="cell" className="num lead-cell">{fmtDateIn(p.createdAt, lang)}</td>
                  <td role="cell" data-label={b.colPlan}>{p.plan === "yearly" ? b.yearly : b.monthly}</td>
                  <td role="cell" className="num" data-label={b.colAmount}>{omr(p.amountBaisa)} {b.omr}</td>
                  <td role="cell" data-label={b.colMethod}>{b.methods[p.method] ?? p.method}</td>
                  <td role="cell" className="num" data-label={b.colUntil}>{dateOnly(p.paidUntil, t.locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </>
  );
}
