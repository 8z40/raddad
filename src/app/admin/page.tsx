import Link from "next/link";
import CountUp from "@/components/CountUp";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { PLANS, WARN_DAYS, accessOf, isPlan, omr, type Access } from "@/lib/billing";
import { STATE_LABEL, dayAr } from "@/lib/admin";

const FILTERS = ["all", "soon", "idle", "active", "unpaid", "expired", "suspended"] as const;
type Filter = (typeof FILTERS)[number];
const FILTER_LABEL: Record<Filter, string> = { all: "الكل", soon: `ينتهي خلال ${WARN_DAYS} أيام`, idle: "مشتركين وما يختمون", active: "مشتركين", unpaid: "ما دفعوا", expired: "منتهي", suspended: "موقوفين" };

export const generateMetadata = async (): Promise<Metadata> => {
  await requireAdmin();
  return { title: "لوحة المنصة" };
};

export default async function AdminHome({ searchParams }: PageProps<"/admin">) {
  await requireAdmin(); // the layout checks too, but a layout is not re-run on client navigation
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 60) : "";
  const filter: Filter = typeof sp.s === "string" && (FILTERS as readonly string[]).includes(sp.s) ? (sp.s as Filter) : "all";
  const now = new Date();
  const since = new Date(now.getTime() - 30 * 864e5);

  const [shops, customers, stamps30, revenue, revenue30, lastStamps, payers] = await Promise.all([
    db.merchant.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true, shopName: true, ownerName: true, email: true, phone: true, city: true, slug: true, createdAt: true,
        trialEndsAt: true, paidUntil: true, plan: true, suspendedAt: true, _count: { select: { customers: true } },
      },
    }),
    db.customer.count(),
    db.stamp.count({ where: { kind: "stamp", voided: false, createdAt: { gte: since } } }),
    db.payment.aggregate({ _sum: { amountBaisa: true }, where: { voidedAt: null } }),
    db.payment.aggregate({ _sum: { amountBaisa: true }, where: { voidedAt: null, createdAt: { gte: since } } }),
    db.stamp.groupBy({ by: ["merchantId"], _max: { createdAt: true } }),
    db.payment.groupBy({ by: ["merchantId"], where: { voidedAt: null } }),
  ]);

  const last = new Map(lastStamps.map((s) => [s.merchantId, s._max.createdAt]));
  const rows = shops.map((s) => ({ ...s, access: accessOf(s, now) as Access }));
  const count = (st: Access["state"]) => rows.filter((r) => r.access.state === st).length;
  const newShops = shops.filter((s) => s.createdAt >= since).length;
  // Paying shops whose period ends within WARN_DAYS: contact them before stamping stops.
  const endingSoon = (r: (typeof rows)[number]) => r.access.state === "active" && r.access.daysLeft <= WARN_DAYS;
  const soonCount = rows.filter(endingSoon).length;

  // How the business is going (not just today's snapshot):
  const week = 7 * 864e5;
  const open = rows.filter((r) => r.access.state === "active" || r.access.state === "trial");
  // Monthly revenue if every paying shop renews: monthly plan at its regular price, yearly spread over 12 months.
  const mrrBaisa = rows.filter((r) => r.access.state === "active" && isPlan(r.plan))
    .reduce((sum, r) => sum + Math.round(PLANS[r.plan as keyof typeof PLANS].amountBaisa / PLANS[r.plan as keyof typeof PLANS].months), 0);
  const signups = (from: number, to: number) => shops.filter((s) => s.createdAt.getTime() >= now.getTime() - from && s.createdAt.getTime() < now.getTime() - to).length;
  const thisWeek = signups(week, 0), lastWeek = signups(2 * week, week);
  const paidShare = shops.length ? Math.round((payers.length / shops.length) * 100) : 0;
  // A subscribed shop that hasn't stamped for a week is likely to leave: call them.
  const idle = (r: (typeof rows)[number]) =>
    (r.access.state === "active" || r.access.state === "trial") && !((last.get(r.id)?.getTime() ?? 0) >= now.getTime() - week);
  const idleCount = rows.filter(idle).length;
  const activeUse = open.length - idleCount;

  const needle = q.toLowerCase();
  const digits = q.replace(/\D/g, "");
  const shown = rows.filter((r) =>
    (filter === "all" || (filter === "soon" ? endingSoon(r) : filter === "idle" ? idle(r) : r.access.state === filter || (filter === "active" && r.access.state === "trial"))) &&
    (!q || [r.shopName, r.ownerName, r.email, r.slug, r.city ?? ""].some((v) => v.toLowerCase().includes(needle)) ||
      (!!digits && (r.phone ?? "").includes(digits))));
  if (filter === "soon") shown.sort((a, b) => (a.paidUntil?.getTime() ?? 0) - (b.paidUntil?.getTime() ?? 0)); // soonest first

  return (
    <>
      {sp.ok === "deleted" && <p className="alert ok" role="status">انحذف المحل وكل بياناته. انكتب سطر عنه في سجل الإدارة.</p>}
      <div className="head">
        <div><h1>لوحة المنصة</h1><p className="mute">كل المحلات المسجّلة في ردّاد · آخر 30 يوم للأرقام المؤقتة</p></div>
      </div>

      <h2 style={{ margin: "4px 0 -4px" }}>كيف ماشي الشغل</h2>
      <section className="stats" aria-label="كيف ماشي الشغل">
        <div className="stat"><b>{omr(mrrBaisa)}</b><span>ر.ع دخل شهري متوقع (لو كل المشتركين جدّدوا)</span></div>
        <div className="stat"><b><CountUp value={thisWeek} /></b><span>تسجيل هذا الأسبوع
          <span className="small" style={{ display: "block", color: thisWeek >= lastWeek ? "var(--ok)" : "var(--bad)", fontWeight: 600 }}>
            {thisWeek === lastWeek ? "نفس" : thisWeek > lastWeek ? "أكثر من" : "أقل من"} الأسبوع اللي قبله ({lastWeek})</span></span></div>
        <div className="stat"><b>{paidShare}%</b><span>من المحلات المسجّلة دفعت ({payers.length} من {shops.length})</span></div>
        <div className="stat"><b><CountUp value={activeUse} /></b><span>من {open.length} مشترك ختموا آخر 7 أيام</span></div>
        <Link className="stat" href="/admin?s=idle" style={{ textDecoration: "none", borderColor: idleCount ? "var(--bad)" : undefined }}>
          <b style={{ color: idleCount ? "var(--bad)" : undefined }}><CountUp value={idleCount} /></b><span>مشترك ما ختم من أسبوع: تواصل معهم</span></Link>
      </section>

      <h2 style={{ margin: "4px 0 -4px" }}>الوضع الحين</h2>
      <section className="stats" aria-label="أرقام المنصة">
        <div className="stat"><b><CountUp value={shops.length} /></b><span>محل مسجّل ({newShops} جديد)</span></div>
        <div className="stat"><b><CountUp value={count("active") + count("trial")} /></b><span>مشترك فعّال</span></div>
        <Link className="stat" href="/admin?s=soon" style={{ textDecoration: "none", borderColor: soonCount ? "var(--gold)" : undefined }}>
          <b style={{ color: soonCount ? "var(--gold-ink)" : undefined }}><CountUp value={soonCount} /></b><span>ينتهي خلال {WARN_DAYS} أيام</span></Link>
        <div className="stat"><b><CountUp value={count("unpaid")} /></b><span>ما دفع للحين</span></div>
        <div className="stat"><b><CountUp value={count("expired")} /></b><span>اشتراك منتهي</span></div>
        <div className="stat"><b><CountUp value={count("suspended")} /></b><span>موقوف</span></div>
        <div className="stat"><b><CountUp value={customers} /></b><span>زبون في كل المحلات</span></div>
        <div className="stat"><b><CountUp value={stamps30} /></b><span>ختم آخر 30 يوم</span></div>
        <div className="stat"><b>{omr(revenue30._sum.amountBaisa ?? 0)}</b><span>ر.ع آخر 30 يوم (الكل {omr(revenue._sum.amountBaisa ?? 0)})</span></div>
      </section>

      <form className="panel" style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "end", padding: 14 }}>
        <label style={{ flex: "1 1 240px" }}>بحث<input name="q" dir="auto" defaultValue={q} placeholder="اسم المحل، صاحبه، الإيميل، الرقم، المدينة" /></label>
        <input type="hidden" name="s" value={filter} />
        <button className="btn dark" type="submit">بحث</button>
        <div style={{ flex: "1 1 100%" }}>
          <span className="seg-label">الحالة</span>
          <nav className="seg" aria-label="الحالة">
            {FILTERS.map((f) => (
              <Link key={f} href={{ pathname: "/admin", query: { ...(q ? { q } : {}), ...(f === "all" ? {} : { s: f }) } }} aria-current={f === filter ? "true" : undefined} scroll={false}>{FILTER_LABEL[f]}</Link>
            ))}
          </nav>
        </div>
      </form>

      <section className="panel scroll" style={{ padding: 8 }}>
        <p className="small mute" style={{ padding: "6px 10px" }}>{shown.length} محل</p>
        {shown.length === 0 ? <p className="mute" style={{ padding: "6px 10px 14px" }}>ما في محلات تطابق البحث.</p> : (
          <table role="table" className="tbl stack">
            <thead role="rowgroup"><tr role="row">
              <th role="columnheader">المحل</th><th role="columnheader">صاحبه</th><th role="columnheader">التواصل</th><th role="columnheader">الحالة</th><th role="columnheader">ينتهي</th>
              <th role="columnheader" className="num">الزبائن</th><th role="columnheader">آخر ختم</th><th role="columnheader">سجّل</th>
            </tr></thead>
            <tbody role="rowgroup">
              {shown.map((r) => {
                const st = STATE_LABEL[r.access.state];
                const soon = endingSoon(r) && r.access.state === "active" ? r.access.daysLeft : null;
                const lastAt = last.get(r.id);
                return (
                  <tr role="row" key={r.id}>
                    <td role="cell" className="lead-cell"><Link href={`/admin/shops/${r.id}`} style={{ fontWeight: 700 }}>{r.shopName}</Link>{r.city && <div className="small mute">{r.city}</div>}</td>
                    <td role="cell" data-label="صاحبه">{r.ownerName}</td>
                    <td role="cell" data-label="التواصل"><div style={{ display: "grid", gap: 2, minWidth: 0, overflowWrap: "anywhere" }}><div dir="ltr" style={{ textAlign: "end" }}>{r.email}</div>{r.phone && <div className="small mute" dir="ltr" style={{ textAlign: "end" }}>{r.phone}</div>}</div></td>
                    <td role="cell" data-label="الحالة"><span className={`pill${st.ok && soon === null ? " ok" : ""}`}>{soon === null ? st.text : "ينتهي قريب"}</span></td>
                    <td role="cell" className="num" data-label="ينتهي">{r.paidUntil ? dayAr(r.paidUntil) : "—"}{soon !== null && <div className="small" style={{ color: "var(--gold-ink)", fontWeight: 700 }}>{soon <= 1 ? "اليوم" : soon === 2 ? "بعد يومين" : `بعد ${soon} أيام`}</div>}</td>
                    <td role="cell" className="num" data-label="الزبائن">{r._count.customers}</td>
                    <td role="cell" className="num" data-label="آخر ختم">{lastAt ? dayAr(lastAt) : "—"}</td>
                    <td role="cell" className="num" data-label="سجّل">{dayAr(r.createdAt)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}
