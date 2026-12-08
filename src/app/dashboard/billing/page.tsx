import { requireMerchant } from "@/lib/auth";
import { db } from "@/lib/db";
import { startCheckout } from "@/lib/actions";
import { PLANS, accessOf, omr, priceFor, type PlanKey } from "@/lib/billing";
import { fmtDateIn } from "@/lib/i18n";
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
  const payments = await db.payment.findMany({ where: { merchantId: m.id }, orderBy: { createdAt: "desc" }, take: 24 });
  const hasPaid = payments.length > 0;

  const status =
    access.state === "trial" ? <p className="alert ok">{b.trial(access.daysLeft)}</p>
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

      <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,260px),1fr))", gap: 16 }}>
        {(Object.keys(PLANS) as PlanKey[]).map((k) => (
          <form key={k} action={startCheckout} className="panel" style={{ display: "grid", gap: 12, alignContent: "start",
            borderColor: sp.plan === k ? "var(--gold)" : undefined }}>
            <input type="hidden" name="plan" value={k} />
            <h2>{b[k]} {k === "yearly" && <span className="pill ok">{b.yearlyNote}</span>}</h2>
            {(() => {
              const now = priceFor(k, hasPaid), regular = PLANS[k].amountBaisa;
              return now < regular ? (
                <div style={{ display: "grid", gap: 2 }}>
                  <span className="pill ok" style={{ justifySelf: "start" }}>{b.firstMonth}</span>
                  <p><b style={{ fontSize: 34, fontVariantNumeric: "tabular-nums" }}>{omr(now)}</b> <span className="mute">{b.omr}</span> <s className="mute">{omr(regular)}</s></p>
                  <p className="small mute">{b.thenPrice(omr(regular))}</p>
                </div>
              ) : (
                <p><b style={{ fontSize: 34, fontVariantNumeric: "tabular-nums" }}>{omr(regular)}</b> <span className="mute">{k === "monthly" ? b.perMonth : b.perYear}</span></p>
              );
            })()}
            <ul style={{ margin: 0, paddingInlineStart: 18, display: "grid", gap: 4 }}>{b.features.map((f) => <li key={f}>{f}</li>)}</ul>
            <button className="btn dark block" type="submit">{b.pay}</button>
          </form>
        ))}
      </section>
      {access.state === "trial" && <p className="small mute">{b.addedNote}</p>}

      {payments.length > 0 && (
        <section className="panel scroll" style={{ padding: 8 }}>
          <h2 style={{ padding: "6px 10px" }}>{b.history}</h2>
          <table className="tbl">
            <thead><tr><th>{b.colDate}</th><th>{b.colPlan}</th><th className="num">{b.colAmount}</th><th>{b.colMethod}</th><th>{b.colUntil}</th></tr></thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id}>
                  <td className="num">{fmtDateIn(p.createdAt, lang)}</td>
                  <td>{p.plan === "yearly" ? b.yearly : b.monthly}</td>
                  <td className="num">{omr(p.amountBaisa)} {b.omr}</td>
                  <td>{b.methods[p.method] ?? p.method}</td>
                  <td className="num">{dateOnly(p.paidUntil, t.locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </>
  );
}
