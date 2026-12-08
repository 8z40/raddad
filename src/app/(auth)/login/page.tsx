import Link from "next/link";
import { login } from "@/lib/actions";
import { getT, titleOf } from "@/lib/lang";
import LangSwitch from "@/components/LangSwitch";
import PasswordInput from "@/components/PasswordInput";

export const generateMetadata = () => titleOf("login");

export default async function Login({ searchParams }: PageProps<"/login">) {
  const { e } = await searchParams;
  const { t } = await getT();
  const l = t.login;
  return (
    <main className="auth">
      <LangSwitch className="langswitch corner" />
      <form className="box form" action={login}>
        <Link className="brand" href="/"><i>{t.brandMark}</i>{t.brand}</Link>
        <h1>{l.title}</h1>
        {e && <p className="alert bad" role="alert">{e === "slow" ? l.slow : l.bad}</p>}
        <label>{t.common.email}<input name="email" type="email" required autoComplete="email" dir="ltr" /></label>
        <label>{t.common.password}<PasswordInput name="password" required autoComplete="current-password" show={t.common.showPw} hide={t.common.hidePw} /></label>
        <p className="small" style={{ marginTop: -6 }}><Link href="/forgot">{l.forgot}</Link></p>
        <button className="btn block" type="submit">{l.submit}</button>
        <p className="small">{l.noAccount} <Link href="/signup">{l.signup}</Link></p>
      </form>
    </main>
  );
}
