import Link from "next/link";
import { signup } from "@/lib/actions";
import { pick, DICT } from "@/lib/i18n";
import { getT, titleOf } from "@/lib/lang";
import LangSwitch from "@/components/LangSwitch";
import PasswordInput from "@/components/PasswordInput";
import { sitePage } from "@/lib/url";

export const generateMetadata = () => titleOf("signup");

export default async function Signup({ searchParams }: PageProps<"/signup">) {
  const { e } = await searchParams;
  const { t } = await getT();
  const s = t.signup;
  const err = pick(s.errors, e);
  const values = DICT.ar.signup.types; // stored in Arabic whatever the label language
  return (
    <main className="auth">
      <LangSwitch className="langswitch corner" />
      <form className="box form" action={signup}>
        <Link className="brand" href="/"><i aria-hidden="true">{t.brandMark}</i>{t.brand}</Link>
        <div><h1>{s.title}</h1><p className="mute">{s.lead}</p></div>
        {err && <p className="alert bad" role="alert">{err}</p>}
        <div className="row2">
          <label>{s.ownerName}<input name="ownerName" dir="auto" required autoComplete="name" /></label>
          <label>{s.shopName}<input name="shopName" dir="auto" required /></label>
        </div>
        <div className="row2">
          <label>{s.type}
            <select name="businessType" defaultValue={values[0]}>
              {values.map((v, i) => <option key={v} value={v}>{s.types[i]}</option>)}
            </select>
          </label>
          <label>{s.city}<input name="city" dir="auto" placeholder={s.cityPh} /></label>
        </div>
        <label>{s.phone}<input name="phone" required inputMode="tel" placeholder="9xxxxxxx" autoComplete="tel" dir="ltr" /></label>
        <label>{t.common.email}<input name="email" type="email" required autoComplete="email" dir="ltr" /></label>
        <label>{t.common.password}<PasswordInput name="password" required minLength={8} maxLength={200} autoComplete="new-password" state={e === "password" ? "wrong" : null} show={t.common.showPw} hide={t.common.hidePw} /></label>
        <button className="btn block" type="submit">{s.submit}</button>
        <p className="small mute">{s.agreeA}{(() => {
          // The merchant terms live on the marketing site; without SITE_ORIGINS (local) they show as plain text.
          const terms = sitePage("terms.html");
          return terms ? <a href={terms} target="_blank" rel="noopener">{s.terms}</a> : s.terms;
        })()}{s.agreeB}<a href="/privacy">{s.privacy}</a>.</p>
        <p className="small">{s.have} <Link href="/login">{s.login}</Link></p>
      </form>
    </main>
  );
}
