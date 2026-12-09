import type { Metadata } from "next";
import { db } from "@/lib/db";
import { hashToken } from "@/lib/auth";
import { acceptStaffInvite } from "@/lib/actions";
import { getT } from "@/lib/lang";
import LangSwitch from "@/components/LangSwitch";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t.titles.staffInvite, robots: { index: false } };
}

// Opening the link only shows this page; signing in needs a tap (POST), so WhatsApp link
// previews and scanners can't use up the one-time link.
export default async function StaffInvite({ params, searchParams }: PageProps<"/staff/[token]">) {
  const { token } = await params;
  const { e } = await searchParams;
  const { t } = await getT();
  const v = t.invite;
  const s = /^[A-Za-z0-9_-]{20,80}$/.test(token)
    ? await db.staff.findUnique({ where: { inviteTokenHash: hashToken(token) }, include: { merchant: true } })
    : null;
  const valid = s && s.active && s.inviteExpiresAt && s.inviteExpiresAt > new Date();

  return (
    <main className="auth">
      <LangSwitch className="langswitch corner" />
      <div className="box" style={{ textAlign: "center", justifyItems: "center" }}>
        <span className="brand"><i aria-hidden="true">{t.brandMark}</i>{t.brand}</span>
        {valid && !e ? (
          <form action={acceptStaffInvite} className="form" style={{ width: "100%" }}>
            <input type="hidden" name="token" value={token} />
            <h1>{v.hello(s.name)}</h1>
            <p className="mute">{v.joining} <b>{s.merchant.shopName}</b>. {v.can}</p>
            <button className="btn block big" type="submit">{v.signIn}</button>
            <p className="small mute">{v.note}</p>
          </form>
        ) : (
          <>
            <h1>{t.common.linkDead}</h1>
            <p className="mute">{e === "slow" ? t.common.slow : v.dead}</p>
          </>
        )}
      </div>
    </main>
  );
}
