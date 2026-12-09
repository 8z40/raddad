import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { logout } from "@/lib/actions";
import { db } from "@/lib/db";

// No title here: metadata is sent even with the 404, and a title would give the panel away.
export const metadata: Metadata = { robots: { index: false, follow: false } };

// Platform admin shell. Only accounts with isPlatformAdmin get in (everyone else sees a 404).
// Arabic only: it is used by the Raddad team, not by shops.
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const me = await requireAdmin();
  const openLeads = await db.lead.count({ where: { handledAt: null } });
  return (
    <div className="shell" dir="rtl" lang="ar">
      <aside className="side">
        <Link className="brand" href="/admin"><i aria-hidden="true">ر</i>ردّاد · المنصة</Link>
        <nav>
          <Link href="/admin">المحلات</Link>
          <Link href="/admin/log">سجل الإدارة</Link>
          <Link href="/admin/leads">طلبات التواصل{openLeads > 0 && <span className="pill" style={{ marginInlineStart: 8 }}>{openLeads}</span>}</Link>
          <Link href="/dashboard">لوحة محلي</Link>
        </nav>
        <div className="who">
          <span>{me.email}</span>
          <form action={logout}><button type="submit">تسجيل خروج</button></form>
        </div>
      </aside>
      <main className="main">{children}</main>
    </div>
  );
}
