import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { deleteShop, endSubscription, recordPayment, setSuspended, voidPayment } from "@/lib/admin-actions";
import { accessOf, dealUsed, omr, priceFor } from "@/lib/billing";
import { ADMIN_ACTION, STATE_LABEL, dayAr } from "@/lib/admin";
import { fmtDateIn, waLink } from "@/lib/i18n";
import PendingButton from "@/components/PendingButton";

const OK: Record<string, string> = {
  paid: "انسجّلت الدفعة وانمدّ الاشتراك.",
  suspended: "انوقف المحل. الختم واشتراك الزبائن الجدد متوقفين.",
  resumed: "انرفع الإيقاف. المحل يرجع حسب اشتراكه.",
  ended: "انتهى اشتراك المحل الحين. يرجع لو دفع من جديد.",
  voided: "انلغت الدفعة وانقصت أيامها من الاشتراك.",
};
const ERR: Record<string, string> = {
  sure: "ما صار شي: علّم على «متأكد» أول.",
  gone: "الدفعة هذي ملغاة من قبل أو مو موجودة.",
  confirm: "ما انحذف المحل: الإيميل اللي كتبته ما يطابق إيميل المحل.",
  self: "ما تقدر تحذف محلك أنت (الحساب اللي داخل فيه).",
  ref: "رقم المرجع هذا مستخدم قبل، فما انسجّلت الدفعة مرتين.",
  amount: "المبلغ مو صحيح. اكتبه بالريال، مثلًا 7 أو 1.5.",
  plan: "اختر الباقة.",
  dup: "فيه دفعة لهذا المحل انسجّلت قبل أقل من دقيقتين، فما سجّلنا هذي عشان ما تتكرر. إذا هي فعلًا دفعة ثانية، اكتب رقم المرجع.",
};

export const generateMetadata = async (): Promise<Metadata> => {
  await requireAdmin();
  return { title: "لوحة المنصة" };
};

export default async function AdminShop({ params, searchParams }: PageProps<"/admin/shops/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  const since = new Date(Date.now() - 30 * 864e5);
  const m = await db.merchant.findUnique({
    where: { id },
    include: {
      program: true,
      payments: { orderBy: { createdAt: "desc" }, take: 50 },
      _count: { select: { customers: true, cards: true, staff: true } },
    },
  });
  if (!m) notFound();
  const [stamps, stamps30, redeems, lastStamp, logs] = await Promise.all([
    db.stamp.count({ where: { merchantId: m.id, kind: "stamp", voided: false } }),
    db.stamp.count({ where: { merchantId: m.id, kind: "stamp", voided: false, createdAt: { gte: since } } }),
    db.stamp.count({ where: { merchantId: m.id, kind: "redeem", voided: false } }),
    db.stamp.findFirst({ where: { merchantId: m.id }, orderBy: { createdAt: "desc" }, select: { createdAt: true } }),
    db.adminLog.findMany({ where: { merchantId: m.id }, orderBy: { createdAt: "desc" }, take: 30 }),
  ]);
  const access = accessOf(m);
  const st = STATE_LABEL[access.state];
  const valid = m.payments.filter((p) => !p.voidedAt);
  const monthlyUsed = dealUsed("monthly", m, valid), yearlyUsed = dealUsed("yearly", m, valid);
  const ok = typeof sp.ok === "string" ? OK[sp.ok] : undefined;
  const err = typeof sp.e === "string" ? ERR[sp.e] : undefined;

  return (
    <>
      <p className="small"><Link href="/admin">← كل المحلات</Link></p>
      {ok && <p className="alert ok" role="status">{ok}</p>}
      {err && <p className="alert bad" role="alert">{err}</p>}

      <div className="head">
        <div>
          <h1>{m.shopName} <span className={`pill${st.ok ? " ok" : ""}`} style={{ verticalAlign: "middle" }}>{st.text}</span></h1>
          <p className="mute">
            {access.state === "active" && `مشترك (${m.plan === "yearly" ? "سنوي" : "شهري"}) لين ${dayAr(access.until)}`}
            {access.state === "trial" && `تجربة قديمة لين ${dayAr(access.until)}`}
            {access.state === "unpaid" && "سجّل وما دفع الشهر الأول للحين"}
            {access.state === "expired" && `انتهى الاشتراك في ${dayAr(access.since)}`}
            {access.state === "suspended" && `موقوف من ${dayAr(access.since)}${m.suspendNote ? ` · ${m.suspendNote}` : ""}`}
          </p>
        </div>
        <Link className="btn ghost" href={`/j/${m.slug}`} target="_blank">صفحة اشتراك الزبائن</Link>
      </div>

      <section className="stats" aria-label="أرقام المحل">
        <div className="stat"><b>{m._count.customers}</b><span>زبون</span></div>
        <div className="stat"><b>{stamps30}</b><span>ختم آخر ٣٠ يوم</span></div>
        <div className="stat"><b>{stamps}</b><span>ختم من البداية</span></div>
        <div className="stat"><b>{redeems}</b><span>مكافأة انصرفت</span></div>
        <div className="stat"><b>{m._count.staff}</b><span>موظف</span></div>
      </section>

      <section className="panel" style={{ display: "grid", gap: 6 }}>
        <h2>البيانات</h2>
        <table className="tbl"><tbody>
          <tr><th>صاحب المحل</th><td>{m.ownerName}</td></tr>
          <tr><th>الإيميل</th><td dir="ltr" style={{ textAlign: "end" }}>{m.email}</td></tr>
          <tr><th>الرقم</th><td style={{ textAlign: "end" }}>{m.phone ? (
            <span style={{ display: "inline-flex", gap: 10, alignItems: "center", flexWrap: "wrap", justifyContent: "flex-end" }}>
              <span dir="ltr">{m.phone}</span>
              <a className="btn ghost" style={{ minHeight: 36, padding: "4px 14px" }} href={waLink(`هلا ${m.ownerName}، معك فريق ردّاد بخصوص محل «${m.shopName}».`, m.phone.startsWith("+") ? m.phone : `968${m.phone}`)}
                target="_blank" rel="noopener noreferrer">واتساب</a>
            </span>
          ) : "—"}</td></tr>
          <tr><th>المدينة</th><td>{m.city ?? "—"}</td></tr>
          <tr><th>نوع النشاط</th><td>{m.businessType ?? "—"}</td></tr>
          <tr><th>الرابط</th><td dir="ltr" style={{ textAlign: "end" }}>/j/{m.slug}</td></tr>
          <tr><th>البطاقة</th><td>{m.program ? `${m.program.visitsRequired} زيارات · ${m.program.reward}` : "ما جهّزها للحين"}</td></tr>
          <tr><th>سجّل</th><td>{dayAr(m.createdAt)}</td></tr>
          <tr><th>آخر ختم</th><td>{lastStamp ? dayAr(lastStamp.createdAt) : "—"}</td></tr>
        </tbody></table>
      </section>

      <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,320px),1fr))", gap: 16 }}>
        <form action={recordPayment} className="panel" style={{ display: "grid", gap: 12, alignContent: "start" }}>
          <h2>تسجيل دفعة</h2>
          <p className="small mute">للتحويل البنكي لين يشتغل الدفع الإلكتروني. المدة تنضاف على الباقي من اشتراكه.</p>
          <input type="hidden" name="id" value={m.id} />
          <fieldset className="choices">
            <legend className="seg-label">الباقة</legend>
            <label className="choice"><input type="radio" name="plan" value="monthly" defaultChecked />
              <span>شهري<small>{omr(priceFor("monthly", monthlyUsed))} ر.ع{!monthlyUsed && " · الشهر الأول"}</small></span></label>
            <label className="choice"><input type="radio" name="plan" value="yearly" />
              <span>سنوي<small>{omr(priceFor("yearly", yearlyUsed))} ر.ع{yearlyUsed ? " · شهرين مجانًا" : " · أول سنة بخصم"}</small></span></label>
          </fieldset>
          <label>المبلغ بالريال (اختياري)<input name="amount" inputMode="decimal" dir="ltr" placeholder="اتركه فاضي = سعر الباقة" /></label>
          <label>رقم مرجع التحويل<input name="reference" dir="ltr" maxLength={80} placeholder="يمنع تسجيل نفس التحويل مرتين" /></label>
          <label>ملاحظة<input name="note" maxLength={200} /></label>
          <PendingButton className="btn dark" pendingText="جاري التسجيل…">سجّل الدفعة</PendingButton>
        </form>

        <form action={setSuspended} className="panel" style={{ display: "grid", gap: 12, alignContent: "start",
          borderColor: m.suspendedAt ? "var(--bad)" : undefined }}>
          <h2>{m.suspendedAt ? "رفع الإيقاف" : "إيقاف المحل"}</h2>
          <input type="hidden" name="id" value={m.id} />
          <input type="hidden" name="on" value={m.suspendedAt ? "0" : "1"} />
          {m.suspendedAt ? (
            <p className="small mute">يرجع المحل يختم ويستقبل زبائن إذا اشتراكه فعّال.</p>
          ) : (
            <>
              <p className="small mute">يوقف الختم واشتراك الزبائن الجدد حتى لو دافع. بطاقات الزبائن ما تنحذف، وصاحب المحل يشوف رسالة إن حسابه موقوف.</p>
              <label>السبب (يظهر لك بس)<input name="note" maxLength={200} /></label>
              <label style={{ display: "flex", gap: 10, alignItems: "center", fontWeight: 600 }}>
                <input type="checkbox" name="sure" value="1" required style={{ width: 22, height: 22 }} />متأكد، أوقف هذا المحل
              </label>
            </>
          )}
          <PendingButton className={`btn ${m.suspendedAt ? "dark" : "ghost"}`} pendingText="لحظة…"
            style={m.suspendedAt ? undefined : { color: "var(--bad)", borderColor: "var(--bad)" }}>
            {m.suspendedAt ? "رفع الإيقاف" : "أوقف المحل"}
          </PendingButton>
        </form>

        {(access.state === "active" || access.state === "trial") && (
          <form action={endSubscription} className="panel" style={{ display: "grid", gap: 12, alignContent: "start" }}>
            <h2>إنهاء الاشتراك</h2>
            <input type="hidden" name="id" value={m.id} />
            <p className="small mute">ينهي {access.state === "trial" ? "الفترة التجريبية" : "الأيام المدفوعة"} الحين، فيوقف الختم واشتراك الزبائن الجدد لين يدفع من جديد. يختلف عن الإيقاف: الإيقاف مؤقت ويخلي أيامه محفوظة، وهذا ما يخلي شي. بطاقات الزبائن ما تنحذف.</p>
            <label>السبب (يظهر لك بس)<input name="note" maxLength={200} /></label>
            <label style={{ display: "flex", gap: 10, alignItems: "center", fontWeight: 600 }}>
                <input type="checkbox" name="sure" value="1" required style={{ width: 22, height: 22 }} />متأكد، أنهِ اشتراك هذا المحل
              </label>
            <PendingButton className="btn ghost" pendingText="لحظة…" style={{ color: "var(--bad)", borderColor: "var(--bad)" }}>أنهِ الاشتراك الحين</PendingButton>
          </form>
        )}
      </section>

      <section className="panel scroll" style={{ padding: 8 }}>
        <h2 style={{ padding: "6px 10px" }}>المدفوعات</h2>
        {m.payments.length === 0 ? <p className="mute" style={{ padding: "6px 10px 14px" }}>ما في دفعات.</p> : (
          <table role="table" className="tbl stack">
            <thead role="rowgroup"><tr role="row"><th role="columnheader">التاريخ</th><th role="columnheader">الباقة</th><th role="columnheader" className="num">المبلغ</th><th role="columnheader">المرجع</th><th role="columnheader">لين</th><th role="columnheader">ملاحظة</th><th role="columnheader"></th></tr></thead>
            <tbody role="rowgroup">
              {m.payments.map((p) => (
                <tr role="row" key={p.id} className={p.voidedAt ? "voided" : undefined}>
                  <td role="cell" className="lead-cell num">{dayAr(p.createdAt)}{p.voidedAt && <span className="pill" style={{ marginInlineStart: 8 }}>ملغاة</span>}</td>
                  <td role="cell" data-label="الباقة">{p.plan === "yearly" ? "سنوي" : "شهري"}</td>
                  <td role="cell" className="num" data-label="المبلغ">{omr(p.amountBaisa)} ر.ع</td>
                  <td role="cell" data-label="المرجع"><span dir="ltr">{p.reference ?? "—"}</span></td>
                  <td role="cell" className="num" data-label="لين">{dayAr(p.paidUntil)}</td>
                  <td role="cell" className="small" data-label="ملاحظة">{[p.note, p.voidNote].filter(Boolean).join(" · ")}</td>
                  <td role="cell" className="acts">
                    {!p.voidedAt && (
                      <details>
                        <summary className="btn ghost" style={{ minHeight: 40, padding: "0 14px", fontSize: 15.5 }}>ألغِ الدفعة</summary>
                        <form action={voidPayment} style={{ display: "grid", gap: 10, marginTop: 10, minWidth: 240 }}>
                          <input type="hidden" name="id" value={m.id} />
                          <input type="hidden" name="payment" value={p.id} />
                          <p className="small mute" style={{ margin: 0 }}>للدفعة اللي انسجلت بالغلط: تنقص {p.months === 12 ? "سنة" : "شهر"} من اشتراك المحل، وتظل في السجل مكتوب عليها «ملغاة».</p>
                          <label>السبب<input name="note" maxLength={200} /></label>
                          <label style={{ display: "flex", gap: 10, alignItems: "center", fontWeight: 600 }}>
                <input type="checkbox" name="sure" value="1" required style={{ width: 22, height: 22 }} />متأكد، ألغِ هذي الدفعة
              </label>
                          <PendingButton className="btn dark" pendingText="لحظة…">ألغِ الدفعة</PendingButton>
                        </form>
                      </details>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="panel scroll" style={{ padding: 8 }}>
        <h2 style={{ padding: "6px 10px" }}>سجل الإدارة</h2>
        {logs.length === 0 ? <p className="mute" style={{ padding: "6px 10px 14px" }}>ما في أي إجراء من الإدارة على هذا المحل.</p> : (
          <table role="table" className="tbl stack">
            <thead role="rowgroup"><tr role="row"><th role="columnheader">الوقت</th><th role="columnheader">الإجراء</th><th role="columnheader">مين</th><th role="columnheader">التفاصيل</th></tr></thead>
            <tbody role="rowgroup">
              {logs.map((l) => (
                <tr role="row" key={l.id}>
                  <td role="cell" className="lead-cell num">{fmtDateIn(l.createdAt, "ar")}</td>
                  <td role="cell" data-label="الإجراء">{ADMIN_ACTION[l.action] ?? l.action}</td>
                  <td role="cell" className="small" data-label="مين"><span dir="ltr">{l.adminEmail}</span></td>
                  <td role="cell" className="small" data-label="التفاصيل">{l.detail ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <details className="panel" style={{ borderColor: "var(--bad)" }}>
        <summary style={{ cursor: "pointer", fontWeight: 700, color: "var(--bad)" }}>حذف المحل نهائيًا</summary>
        <form action={deleteShop} style={{ display: "grid", gap: 12, marginTop: 12, maxWidth: 520 }}>
          <input type="hidden" name="id" value={m.id} />
          <p className="small" style={{ margin: 0 }}>يمسح المحل وكل زبائنه (بطاقاتهم وأختامهم) وموظفيه ودفعاته من قاعدة البيانات. <b>ما يرجع أبدًا.</b> لو تبغى توقفه بس، استخدم «إيقاف المحل» أو «إنهاء الاشتراك».</p>
          <label>اكتب إيميل المحل للتأكيد: <b dir="ltr">{m.email}</b>
            <input name="confirm" dir="ltr" autoComplete="off" required placeholder={m.email} />
          </label>
          <PendingButton className="btn dark" pendingText="جاري الحذف…" style={{ background: "var(--bad)", borderColor: "var(--bad)" }}>احذف المحل نهائيًا</PendingButton>
        </form>
      </details>
    </>
  );
}
