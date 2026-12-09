import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { setLeadHandled } from "@/lib/admin-actions";

const FILTERS = ["new", "done", "all"] as const;
type Filter = (typeof FILTERS)[number];
const FILTER_LABEL: Record<Filter, string> = { new: "جديدة", done: "تم التواصل", all: "الكل" };

const when = (d: Date) =>
  new Intl.DateTimeFormat("ar-OM-u-nu-latn", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Muscat" }).format(d);

/** Omani numbers are 8 digits; add the country code so WhatsApp opens the right chat. */
const waNumber = (phone: string) => {
  const d = phone.replace(/\D/g, "");
  return d.length === 8 ? `968${d}` : d;
};

export const generateMetadata = async (): Promise<Metadata> => {
  await requireAdmin();
  return { title: "طلبات التواصل" };
};

export default async function Leads({ searchParams }: PageProps<"/admin/leads">) {
  await requireAdmin();
  const sp = await searchParams;
  const filter: Filter = typeof sp.s === "string" && (FILTERS as readonly string[]).includes(sp.s) ? (sp.s as Filter) : "new";
  const where = filter === "new" ? { handledAt: null } : filter === "done" ? { handledAt: { not: null } } : {};
  const [leads, open] = await Promise.all([
    db.lead.findMany({ where, orderBy: { createdAt: "desc" }, take: 300 }),
    db.lead.count({ where: { handledAt: null } }),
  ]);

  return (
    <>
      <div className="head">
        <div><h1>طلبات التواصل</h1><p className="mute">اللي عبّوا نموذج «اترك بياناتك» في الموقع · {open} ما تواصلنا معهم للحين</p></div>
      </div>

      <nav className="seg" aria-label="الحالة" style={{ marginBottom: 16 }}>
        {FILTERS.map((f) => (
          <Link key={f} href={f === "new" ? "/admin/leads" : `/admin/leads?s=${f}`} aria-current={f === filter ? "true" : undefined} scroll={false}>{FILTER_LABEL[f]}</Link>
        ))}
      </nav>

      <section className="panel scroll" style={{ padding: 8 }}>
        {leads.length === 0 ? <p className="mute" style={{ padding: "6px 10px 14px" }}>{filter === "new" ? "ما في طلبات جديدة." : "ما في طلبات."}</p> : (
          <table className="tbl" data-leave>
            <thead><tr><th>الاسم</th><th>المحل</th><th>الجوال</th><th>وصل</th><th></th></tr></thead>
            <tbody>
              {leads.map((l) => (
                <tr key={l.id}>
                  <td style={{ fontWeight: 700 }}>{l.name}{l.lang === "en" && <div className="small mute">من الصفحة الإنجليزية</div>}</td>
                  <td>{l.shopName}<div className="small mute">{[l.kind, l.city].filter(Boolean).join(" · ")}</div></td>
                  <td>
                    <div dir="ltr" style={{ fontWeight: 600 }}>{l.phone}</div>
                    <div className="xbtns">
                      <a className="xbtn" href={`tel:${l.phone}`} aria-label={`اتصل على ${l.phone}`}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" /></svg><span>اتصل</span></a>
                      <a className="xbtn wa" href={`https://wa.me/${waNumber(l.phone)}`} target="_blank" rel="noopener noreferrer" aria-label="واتساب"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 20.5l1.3-4.2A8.5 8.5 0 1 1 8 19.4zM9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.6-2-1-1 1a5 5 0 0 1-2.4-2.4l1-1-1-2z" /></svg><span>واتساب</span></a>
                    </div>
                  </td>
                  <td className="num">{when(l.createdAt)}{l.handledAt && <div className="small mute">تواصلنا {when(l.handledAt)}</div>}</td>
                  <td>
                    <form action={setLeadHandled}>
                      <input type="hidden" name="id" value={l.id} />
                      <input type="hidden" name="on" value={l.handledAt ? "0" : "1"} />
                      <input type="hidden" name="s" value={filter} />
                      <button className={`btn ${l.handledAt ? "ghost" : "dark"}`} type="submit">{l.handledAt ? "رجّعها جديدة" : "تم التواصل"}</button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}
