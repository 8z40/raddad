import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuth } from "@/lib/auth";
import { getT } from "@/lib/lang";
import LangSwitch from "@/components/LangSwitch";

export default async function Home() {
  const a = await getAuth();
  if (a) redirect(a.staff ? "/dashboard/scan" : "/dashboard");
  const { t } = await getT();
  return (
    <main className="auth">
      <LangSwitch className="langswitch corner" />
      <div className="box">
        <span className="brand"><i aria-hidden="true">{t.brandMark}</i>{t.brand}</span>
        <h1>{t.home.title}</h1>
        <p className="mute">{t.home.lead}</p>
        <Link className="btn block" href="/signup">{t.home.signup}</Link>
        <Link className="btn ghost block" href="/login">{t.home.login}</Link>
      </div>
    </main>
  );
}
