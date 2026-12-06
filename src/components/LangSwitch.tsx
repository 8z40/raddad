import { setLang } from "@/lib/actions";
import { getT } from "@/lib/lang";

/** Small button that flips the dashboard between Arabic and English. */
export default async function LangSwitch({ className = "langswitch" }: { className?: string }) {
  const { lang, t } = await getT();
  const other = lang === "ar" ? "en" : "ar";
  return (
    <form action={setLang} className={className}>
      <input type="hidden" name="lang" value={other} />
      <button type="submit" lang={other}>{t.switchTo}</button>
    </form>
  );
}
