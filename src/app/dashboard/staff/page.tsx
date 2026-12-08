import { requireMerchant } from "@/lib/auth";
import { db } from "@/lib/db";
import { addStaff, newStaffLink, removeStaff } from "@/lib/actions";
import { baseUrl, qrSvg } from "@/lib/url";
import { fmtDateIn, pick, waLink } from "@/lib/i18n";
import { getT, titleOf } from "@/lib/lang";
import CopyLink from "@/components/CopyLink";

export const generateMetadata = () => titleOf("staff");

export default async function StaffPage({ searchParams }: PageProps<"/dashboard/staff">) {
  const m = await requireMerchant();
  const { lang, t } = await getT();
  const s$ = t.staff;
  const sp = await searchParams;
  const err = pick({ name: s$.errName, max: s$.errMax }, sp.e);
  const staff = await db.staff.findMany({
    where: { merchantId: m.id, active: true },
    orderBy: { createdAt: "asc" },
    include: { _count: { select: { events: { where: { kind: "stamp", voided: false } } } } },
  });

  // Show a freshly issued login link once, right after it was created.
  const invite = typeof sp.invite === "string" && /^[A-Za-z0-9_-]{20,80}$/.test(sp.invite) ? sp.invite : null;
  const who = invite ? staff.find((s) => s.id === sp.who) : undefined;
  const link = invite && who ? `${await baseUrl()}/staff/${invite}` : null;
  const svg = link ? await qrSvg(link) : null;

  return (
    <>
      <div className="head">
        <div>
          <h1>{s$.title}</h1>
          <p className="mute">{s$.lead}</p>
        </div>
      </div>

      {err && <p className="alert bad" role="alert">{err}</p>}
      {sp.removed && <p className="alert ok">{s$.removed}</p>}

      {link && who && svg && (
        <section className="panel" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,240px),1fr))", gap: 20, alignItems: "center", borderColor: "var(--gold)" }}>
          <div style={{ display: "grid", gap: 10 }}>
            <h2>{s$.linkFor(who.name)}</h2>
            <p>{s$.linkHelp}</p>
            <p className="small mute" dir="ltr" style={{ overflowWrap: "anywhere" }}>{link}</p>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              <a className="btn wa" href={waLink(s$.waText(who.name, m.shopName, link))} target="_blank" rel="noopener noreferrer">{s$.whatsapp}</a>
              <CopyLink url={link} label={s$.copy} done={t.common.copied} prompt={t.common.copyPrompt} />
            </div>
            <p className="small mute">{s$.once}</p>
          </div>
          <div style={{ background: "#fff", borderRadius: 16, padding: 12, maxWidth: 240, justifySelf: "center", width: "100%" }} dangerouslySetInnerHTML={{ __html: svg }} />
        </section>
      )}

      <form action={addStaff} className="panel" style={{ display: "flex", gap: 10, alignItems: "end", flexWrap: "wrap" }}>
        <label style={{ flex: "1 1 220px" }}>{s$.name}<input name="name" dir="auto" required maxLength={40} placeholder={s$.namePh} /></label>
        <button className="btn dark" type="submit">{s$.add}</button>
      </form>

      {staff.length === 0 ? (
        <div className="panel empty"><p>{s$.none}</p></div>
      ) : (
        <div className="panel scroll" style={{ padding: 8 }}>
          <table className="tbl">
            <thead><tr><th>{s$.colName}</th><th>{s$.colStatus}</th><th className="num">{s$.colStamps}</th><th>{s$.colAdded}</th><th></th></tr></thead>
            <tbody>
              {staff.map((s) => {
                const pending = s.inviteExpiresAt && s.inviteExpiresAt > new Date();
                return (
                  <tr key={s.id}>
                    <td>{s.name}</td>
                    <td>{s.lastSeenAt ? <span className="pill ok">{s$.signedIn}</span> : pending ? <span className="pill">{s$.waiting}</span> : <span className="pill">{s$.expired}</span>}</td>
                    <td className="num">{s._count.events}</td>
                    <td className="num">{fmtDateIn(s.createdAt, lang)}</td>
                    <td style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      <form action={newStaffLink}>
                        <input type="hidden" name="id" value={s.id} />
                        <button className="btn ghost" style={{ minHeight: 40, padding: "0 14px", fontSize: 15.5 }} type="submit">{s$.newLink}</button>
                      </form>
                      <form action={removeStaff}>
                        <input type="hidden" name="id" value={s.id} />
                        <button className="btn ghost" style={{ minHeight: 40, padding: "0 14px", fontSize: 15.5, color: "var(--bad)" }} type="submit">{s$.remove}</button>
                      </form>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="small mute" style={{ padding: "8px 10px" }}>{s$.newLinkHelp}</p>
        </div>
      )}
    </>
  );
}
