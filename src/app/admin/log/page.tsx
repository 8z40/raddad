import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { ADMIN_ACTION } from "@/lib/admin";
import { fmtDateIn } from "@/lib/i18n";

export const generateMetadata = async (): Promise<Metadata> => {
  await requireAdmin();
  return { title: "سجل الإدارة" };
};

/** Everything done from the admin panel or the server scripts, newest first, across all shops. */
export default async function AdminLog() {
  await requireAdmin();
  const logs = await db.adminLog.findMany({ orderBy: { createdAt: "desc" }, take: 200 });
  const ids = [...new Set(logs.map((l) => l.merchantId).filter((x): x is string => !!x))];
  const shops = new Map(
    (await db.merchant.findMany({ where: { id: { in: ids } }, select: { id: true, shopName: true } })).map((m) => [m.id, m.shopName]),
  );
  return (
    <>
      <div className="head"><div><h1>سجل الإدارة</h1><p className="mute">آخر 200 إجراء: الدفعات، الإيقاف، طلبات التواصل، وصلاحيات المنصة.</p></div></div>
      <section className="panel scroll" style={{ padding: 8 }}>
        {logs.length === 0 ? <p className="mute" style={{ padding: "6px 10px 14px" }}>ما فيه أي إجراء لحد الحين.</p> : (
          <table role="table" className="tbl stack">
            <thead role="rowgroup"><tr role="row"><th role="columnheader">الوقت</th><th role="columnheader">الإجراء</th><th role="columnheader">المحل</th><th role="columnheader">مين</th><th role="columnheader">التفاصيل</th></tr></thead>
            <tbody role="rowgroup">
              {logs.map((l) => (
                <tr role="row" key={l.id}>
                  <td role="cell" className="num lead-cell">{fmtDateIn(l.createdAt, "ar")}</td>
                  <td role="cell" data-label="الإجراء">{ADMIN_ACTION[l.action] ?? l.action}</td>
                  <td role="cell" data-label="المحل">
                    {l.merchantId ? (shops.has(l.merchantId) ? <Link href={`/admin/shops/${l.merchantId}`}>{shops.get(l.merchantId)}</Link> : "محل محذوف") : "—"}
                  </td>
                  <td role="cell" data-label="مين" className="small"><span dir="ltr">{l.adminEmail}</span></td>
                  <td role="cell" data-label="التفاصيل" className="small">{l.detail ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}
