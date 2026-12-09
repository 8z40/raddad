import { requireMerchant } from "@/lib/auth";
import { changeEmail, changePassword, saveShopInfo } from "@/lib/actions";
import { DICT, pick } from "@/lib/i18n";
import { getT, titleOf } from "@/lib/lang";
import { baseUrl } from "@/lib/url";
import PasswordInput from "@/components/PasswordInput";

export const generateMetadata = () => titleOf("settings");

export default async function Settings({ searchParams }: PageProps<"/dashboard/settings">) {
  const m = await requireMerchant();
  const { t } = await getT();
  const st = t.settings;
  const sp = await searchParams;
  // Each form shows its own result: ?s=<section>&ok=… or &e=…
  // password fields: shake on a wrong password, check mark once saved
  const pwState = (section: string, wrongOn: string[]) =>
    sp.s !== section ? null : sp.ok === section ? ("ok" as const) : typeof sp.e === "string" && wrongOn.includes(sp.e) ? ("wrong" as const) : null;
  const msg = (section: string) => {
    if (sp.s !== section) return null;
    const ok = pick(st.ok, sp.ok);
    const err = pick(st.errors, sp.e);
    return ok ? <p className="alert ok" role="status">{ok}</p> : err ? <p className="alert bad" role="alert">{err}</p> : null;
  };
  const values = DICT.ar.signup.types; // stored in Arabic, labelled in the dashboard language
  const known = m.businessType ? values.includes(m.businessType) : true;
  const local = m.phone?.replace(/^\+968/, "") ?? "";
  const joinUrl = `${await baseUrl()}/j/${m.slug}`;

  return (
    <>
      <div className="head">
        <div><h1>{st.title}</h1><p className="mute">{st.lead}</p></div>
      </div>

      <form id="shop" action={saveShopInfo} className="panel form" style={{ scrollMarginTop: 80 }}>
        <h2>{st.shopH}</h2>
        {msg("shop")}
        <div className="row2">
          <label>{st.ownerName}<input name="ownerName" dir="auto" required maxLength={60} defaultValue={m.ownerName} autoComplete="name" /></label>
          <label>{t.signup.shopName}<input name="shopName" dir="auto" required maxLength={60} defaultValue={m.shopName} /></label>
        </div>
        <div className="row2">
          <label>{t.signup.type}
            <select name="businessType" defaultValue={m.businessType ?? values[0]}>
              {!known && m.businessType && <option value={m.businessType}>{m.businessType}</option>}
              {values.map((v, i) => <option key={v} value={v}>{t.signup.types[i]}</option>)}
            </select>
          </label>
          <label>{t.signup.city}<input name="city" dir="auto" maxLength={40} defaultValue={m.city ?? ""} placeholder={t.signup.cityPh} /></label>
        </div>
        <label>{st.phone}<input name="phone" required inputMode="tel" dir="ltr" defaultValue={local} placeholder="9xxxxxxx" autoComplete="tel" /></label>
        <div className="small mute" style={{ display: "grid", gap: 2 }}>
          <span>{st.joinLink}: <bdi dir="ltr">{joinUrl}</bdi></span>
          <span>{st.joinNote}</span>
        </div>
        <div><button className="btn dark" type="submit">{st.saveShop}</button></div>
      </form>

      <form id="email" action={changeEmail} className="panel form" style={{ scrollMarginTop: 80 }}>
        <h2>{st.emailH}</h2>
        {msg("email")}
        <div className="row2">
          <label>{st.newEmail}<input name="email" type="email" required dir="ltr" defaultValue={m.email} autoComplete="email" /></label>
          <label>{st.currentPw}<PasswordInput name="password" required autoComplete="current-password" state={pwState("email", ["wrongpw"])} show={t.common.showPw} hide={t.common.hidePw} /></label>
        </div>
        <div><button className="btn dark" type="submit">{st.saveEmail}</button></div>
      </form>

      <form id="password" action={changePassword} className="panel form" style={{ scrollMarginTop: 80 }}>
        <h2>{st.pwH}</h2>
        {msg("password")}
        <label>{st.currentPw}<PasswordInput name="current" required autoComplete="current-password" state={pwState("password", ["wrongpw"])} show={t.common.showPw} hide={t.common.hidePw} /></label>
        <div className="row2">
          <label>{st.newPw}<PasswordInput name="newPassword" required minLength={8} maxLength={200} autoComplete="new-password" state={pwState("password", ["password", "match"])} show={t.common.showPw} hide={t.common.hidePw} /></label>
          <label>{st.confirmPw}<PasswordInput name="confirm" required minLength={8} maxLength={200} autoComplete="new-password" state={pwState("password", ["match"])} show={t.common.showPw} hide={t.common.hidePw} /></label>
        </div>
        <p className="small mute">{st.pwNote}</p>
        <div><button className="btn dark" type="submit">{st.savePw}</button></div>
      </form>
    </>
  );
}
