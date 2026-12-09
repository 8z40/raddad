import Link from "next/link";
import { isAdmin, requireStamper } from "@/lib/auth";
import { logout } from "@/lib/actions";
import { getT } from "@/lib/lang";
import NavLinks from "@/components/NavLinks";
import BottomNav from "@/components/BottomNav";
import LangSwitch from "@/components/LangSwitch";
import { WARN_DAYS, accessOf } from "@/lib/billing";

// Owner and staff share this shell; owner-only pages call requireMerchant() themselves,
// which sends staff back to the scan screen.
export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const { merchant: m, staff } = await requireStamper();
  const { lang, t } = await getT();
  const access = accessOf(m);
  const admin = !staff && (await isAdmin());
  // Owners see a bar until the first month is paid, when a trial or a paid period is nearly over, or when the subscription has ended.
  const bar = staff ? null
    : access.state === "suspended" ? { bad: true, text: t.billing.barSuspended }
    : access.state === "expired" ? { bad: true, text: t.billing.barExpired }
    : access.state === "unpaid" ? { bad: false, text: t.billing.barUnpaid }
    : access.state === "trial" && access.daysLeft <= WARN_DAYS ? { bad: false, text: t.billing.barTrial(access.daysLeft) }
    : access.state === "active" && access.daysLeft <= WARN_DAYS ? { bad: false, text: t.billing.barEnding(access.daysLeft), renew: true }
    : null;
  return (
    <div className="shell">
      <aside className={`side${staff ? "" : " has-tabs"}`}>
        <Link className="brand" href={staff ? "/dashboard/scan" : "/dashboard"}><i aria-hidden="true">{t.brandMark}</i>{t.brand}</Link>
        <NavLinks role={staff ? "staff" : "owner"} lang={lang} />
        <div className="who">
          <span>{m.shopName}{staff && ` · ${staff.name}`}</span>
          {admin && <Link href="/admin" style={{ color: "var(--gold)", fontWeight: 700 }}>{t.nav.admin}</Link>}
          <LangSwitch />
          <form action={logout}><button type="submit">{t.nav.logout}</button></form>
        </div>
      </aside>
      <main className="main">
        {bar && (
          <p className={`subbar${bar.bad ? " bad" : ""}`} role={bar.bad ? "alert" : "status"}>
            <span>{bar.text}</span> {access.state !== "suspended" && <Link href="/dashboard/billing">{"renew" in bar ? t.billing.renewCta : t.billing.barCta}</Link>}
          </p>
        )}
        {children}
      </main>
      {!staff && <BottomNav lang={lang} />}
    </div>
  );
}
