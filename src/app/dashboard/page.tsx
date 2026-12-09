import Link from "next/link";
import { requireMerchant } from "@/lib/auth";
import { db } from "@/lib/db";
import ConfirmUndo from "@/components/ConfirmUndo";
import { fmtDateIn } from "@/lib/i18n";
import CountUp from "@/components/CountUp";
import { getT, titleOf } from "@/lib/lang";

export const generateMetadata = () => titleOf("home");

export default async function Dashboard({ searchParams }: PageProps<"/dashboard">) {
  const { pw } = await searchParams;
  const m = await requireMerchant();
  const { lang, t } = await getT();
  const d = t.dash;
  const since = new Date(Date.now() - 30 * 864e5);
  const [customers, newCustomers, stamps30, redeems30, ready, recent] = await Promise.all([
    db.customer.count({ where: { merchantId: m.id } }),
    db.customer.count({ where: { merchantId: m.id, createdAt: { gte: since } } }),
    db.stamp.count({ where: { merchantId: m.id, kind: "stamp", voided: false, createdAt: { gte: since } } }),
    db.stamp.count({ where: { merchantId: m.id, kind: "redeem", voided: false, createdAt: { gte: since } } }),
    db.card.count({ where: { merchantId: m.id, stamps: { gte: m.program?.visitsRequired ?? 8 } } }),
    db.stamp.findMany({
      where: { merchantId: m.id },
      orderBy: { createdAt: "desc" },
      take: 12,
      include: { card: { include: { customer: true } }, staff: true },
    }),
  ]);
  // Which events are the latest on their card (only those can be undone).
  const latestPerCard = new Map<string, string>();
  for (const ev of recent) if (!ev.voided && !latestPerCard.has(ev.cardId)) latestPerCard.set(ev.cardId, ev.id);

  return (
    <>
      {pw && <p className="alert ok" role="status">{d.pwChanged}</p>}
      <div className="head">
        <div><h1>{d.hello(m.ownerName)}</h1><p className="mute">{m.shopName} · {d.period}</p></div>
        <Link className="btn big" href="/dashboard/scan">{t.common.scanCta}</Link>
      </div>

      <section className="stats" aria-label={d.statsLabel}>
        <div className="stat"><b><CountUp value={customers} /></b><span>{d.stCustomers}</span></div>
        <div className="stat"><b><CountUp value={newCustomers} /></b><span>{d.stNew}</span></div>
        <div className="stat"><b><CountUp value={stamps30} /></b><span>{d.stStamps}</span></div>
        <div className="stat"><b><CountUp value={redeems30} /></b><span>{d.stRedeems}</span></div>
        <div className="stat"><b><CountUp value={ready} /></b><span>{d.stReady}</span></div>
      </section>

      <section className="panel">
        <h2 style={{ marginBottom: 8 }}>{d.recent}</h2>
        {recent.length === 0 ? (
          <div className="empty">
            <p>{d.empty}</p>
            <Link className="btn dark" href="/dashboard/poster">{t.common.printPoster}</Link>
          </div>
        ) : (
          <div className="scroll">
            <table role="table" className="tbl stack slim">
              <thead role="rowgroup"><tr role="row"><th role="columnheader">{d.colCustomer}</th><th role="columnheader">{d.colAction}</th><th role="columnheader">{d.colBy}</th><th role="columnheader">{d.colTime}</th><th role="columnheader"></th></tr></thead>
              <tbody role="rowgroup">
                {recent.map((ev) => (
                  <tr role="row" key={ev.id} className={ev.voided ? "voided" : undefined}>
                    <td role="cell" className="lead-cell">{ev.card.customer.name}</td>
                    <td role="cell" data-label={d.colAction}>{ev.kind === "redeem" ? <span className="pill ok">{d.redeem}</span> : <span className="pill">{d.stamp}</span>}{ev.voided && d.voided}</td>
                    <td role="cell" data-label={d.colBy}>{ev.staff?.name ?? t.common.you}</td>
                    <td role="cell" className="num" data-label={d.colTime}>{fmtDateIn(ev.createdAt, lang)}</td>
                    <td role="cell" className="acts">
                      {ev.kind === "stamp" && latestPerCard.get(ev.cardId) === ev.id && (
                        <ConfirmUndo id={ev.id} label={d.undo} sure={d.undoSure(ev.card.customer.name)} yes={d.undoYes} no={t.scan.cancel} />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
