import Link from "next/link";
import { requireMerchant } from "@/lib/auth";
import { getT, titleOf } from "@/lib/lang";
import { pick } from "@/lib/i18n";
import CardEditor from "@/components/CardEditor";
import LogoUpload from "@/components/LogoUpload";
import { logoPath } from "@/lib/logo";

export const generateMetadata = () => titleOf("card");

export default async function CardPage({ searchParams }: PageProps<"/dashboard/card">) {
  const m = await requireMerchant();
  const { lang, t } = await getT();
  const c = t.card;
  const { e, saved, welcome, logo } = await searchParams;
  const err = pick({ visits: c.errVisits, reward: c.errReward, logo: c.errLogo }, e);
  const logoUrl = logoPath(m);
  const p = m.program;
  return (
    <>
      <div className="head">
        <div><h1>{c.title}</h1><p className="mute">{c.lead}</p></div>
      </div>
      {welcome && <p className="alert ok">{c.welcome}</p>}
      {saved && <p className="alert ok">{c.saved} <Link href="/dashboard/poster">{t.common.printPoster}</Link></p>}
      {err && <p className="alert bad" role="alert">{err}</p>}
      {logo === "saved" && <p className="alert ok">{c.logoSaved}</p>}
      {logo === "removed" && <p className="alert ok">{c.logoRemoved}</p>}
      <LogoUpload lang={lang} url={logoUrl} shopName={m.shopName} cardColor={p?.color ?? "#2F3B22"} />
      <CardEditor lang={lang} logoUrl={logoUrl} init={{
        shopName: m.shopName,
        color: p?.color ?? "#2F3B22",
        accent: p?.accent ?? "#D9A441",
        visitsRequired: p?.visitsRequired ?? 8,
        reward: p?.reward ?? c.defaultReward,
        stampIcon: p?.stampIcon ?? "star",
        cooldownMinutes: p?.cooldownMinutes ?? 240,
        terms: p?.terms ?? "",
        cardLang: p?.cardLang ?? "ar",
        cardStyle: p?.cardStyle ?? "classic",
        pattern: p?.pattern ?? "dots",
        stampShape: p?.stampShape ?? "circle",
        cardFont: p?.cardFont ?? "modern",
      }} />
    </>
  );
}
