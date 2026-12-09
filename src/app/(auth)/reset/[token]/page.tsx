import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { hashToken } from "@/lib/auth";
import { resetPassword } from "@/lib/actions";
import { pick } from "@/lib/i18n";
import { getT } from "@/lib/lang";
import PasswordInput from "@/components/PasswordInput";

// no-referrer: the token in this URL must not leak to any other site.
export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t.titles.reset, robots: { index: false }, referrer: "no-referrer" };
}

export default async function Reset({ params, searchParams }: PageProps<"/reset/[token]">) {
  const { token } = await params;
  const { e } = await searchParams;
  const { t } = await getT();
  const r = t.reset;
  const m = /^[A-Za-z0-9_-]{20,80}$/.test(token)
    ? await db.merchant.findUnique({ where: { resetTokenHash: hashToken(token) }, select: { resetExpiresAt: true } })
    : null;
  const valid = m?.resetExpiresAt && m.resetExpiresAt > new Date() && e !== "invalid";
  const err = pick(r.errors, e);

  return (
    <main className="auth">
      {valid ? (
        <form className="box form" action={resetPassword}>
          <Link className="brand" href="/"><i aria-hidden="true">{t.brandMark}</i>{t.brand}</Link>
          <h1>{r.title}</h1>
          {err && <p className="alert bad" role="alert">{err}</p>}
          <input type="hidden" name="token" value={token} />
          <label>{r.newPw}<PasswordInput name="password" required minLength={8} maxLength={200} autoComplete="new-password" state={e === "password" || e === "match" ? "wrong" : null} show={t.common.showPw} hide={t.common.hidePw} /></label>
          <label>{r.again}<PasswordInput name="confirm" required minLength={8} maxLength={200} autoComplete="new-password" state={e === "match" ? "wrong" : null} show={t.common.showPw} hide={t.common.hidePw} /></label>
          <button className="btn block" type="submit">{r.save}</button>
          <p className="small mute">{r.note}</p>
        </form>
      ) : (
        <div className="box">
          <Link className="brand" href="/"><i aria-hidden="true">{t.brandMark}</i>{t.brand}</Link>
          <h1>{t.common.linkDead}</h1>
          <p className="mute">{r.dead}</p>
          <Link className="btn block" href="/forgot">{r.again2}</Link>
        </div>
      )}
    </main>
  );
}
