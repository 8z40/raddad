import Link from "next/link";
import { getT, titleOf } from "@/lib/lang";
import LangSwitch from "@/components/LangSwitch";
import LoginForm from "@/components/LoginForm";

export const generateMetadata = () => titleOf("login");

export default async function Login({ searchParams }: PageProps<"/login">) {
  const { e } = await searchParams;
  const { t } = await getT();
  const l = t.login;
  return (
    <main className="auth">
      <LangSwitch className="langswitch corner" />
      <div className="box">
        <Link className="brand" href="/"><i aria-hidden="true">{t.brandMark}</i>{t.brand}</Link>
        <h1>{l.title}</h1>
        <LoginForm l={l} email={t.common.email} password={t.common.password} showPw={t.common.showPw} hidePw={t.common.hidePw}
          initialError={e === "slow" ? "slow" : e ? "bad" : undefined} />
        <p className="small">{l.noAccount} <Link href="/signup">{l.signup}</Link></p>
      </div>
    </main>
  );
}
