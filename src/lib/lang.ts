import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { DICT, LANG_COOKIE, isLang, type Lang } from "./i18n";

/** Dashboard language from the cookie the language switch sets. Arabic unless English was chosen. */
export const getLang = cache(async (): Promise<Lang> => {
  const v = (await cookies()).get(LANG_COOKIE)?.value;
  return isLang(v) ? v : "ar";
});

export async function getT() {
  const lang = await getLang();
  return { lang, t: DICT[lang] };
}

/** For generateMetadata: the page title in the current language. */
export async function titleOf(key: keyof (typeof DICT)["ar"]["titles"]) {
  const { t } = await getT();
  return { title: t.titles[key] };
}
