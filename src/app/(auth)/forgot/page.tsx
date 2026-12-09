import Link from "next/link";
import { requestPasswordReset } from "@/lib/actions";
import { getT, titleOf } from "@/lib/lang";
import LangSwitch from "@/components/LangSwitch";

export const generateMetadata = () => titleOf("forgot");

export default async function Forgot({ searchParams }: PageProps<"/forgot">) {
  const { e, sent } = await searchParams;
  const { t } = await getT();
  const f = t.forgot;
  if (sent) {
    return (
      <main className="auth">
        <div className="box">
          <Link className="brand" href="/"><i aria-hidden="true">{t.brandMark}</i>{t.brand}</Link>
          <h1>{f.sentTitle}</h1>
          <p className="mute">{f.sent}</p>
          <p className="small mute">{f.spam}</p>
          <Link className="btn ghost block" href="/login">{t.common.backToLogin}</Link>
        </div>
      </main>
    );
  }
  return (
    <main className="auth">
      <LangSwitch className="langswitch corner" />
      <form className="box form" action={requestPasswordReset}>
        <Link className="brand" href="/"><i aria-hidden="true">{t.brandMark}</i>{t.brand}</Link>
        <h1>{f.title}</h1>
        <p className="mute">{f.lead}</p>
        {e && <p className="alert bad" role="alert">{e === "slow" ? f.slow : f.errEmail}</p>}
        <label>{t.common.email}<input name="email" type="email" required autoComplete="email" dir="ltr" /></label>
        <button className="btn block" type="submit">{f.send}</button>
        <p className="small"><Link href="/login">{t.common.backToLogin}</Link></p>
      </form>
    </main>
  );
}
