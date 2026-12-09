import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_Arabic, Noto_Kufi_Arabic, Noto_Naskh_Arabic } from "next/font/google";
import { getT } from "@/lib/lang";
import "./globals.css";
import Motion from "@/components/Motion";

const ar = IBM_Plex_Sans_Arabic({
  variable: "--font-ar",
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
});

// Card typefaces a shop can pick (components/LoyaltyCard.tsx). Not preloaded: a page only downloads one if a card uses it.
const naskh = Noto_Naskh_Arabic({ variable: "--font-naskh", subsets: ["arabic", "latin"], weight: ["500", "700"], preload: false });
const kufi = Noto_Kufi_Arabic({ variable: "--font-kufi", subsets: ["arabic", "latin"], weight: ["500", "700"], preload: false });

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: { default: t.brand, template: `%s · ${t.brand}` }, description: t.siteDesc };
}

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#2F3B22" };

// Customer pages are Arabic; they set lang/dir on their own <main> when the dashboard is in English.
export default async function RootLayout({ children }: LayoutProps<"/">) {
  const { lang, t } = await getT();
  return (
    <html lang={lang} dir={t.dir} className={`${ar.variable} ${naskh.variable} ${kufi.variable}`}>
      <body>{children}<Motion /></body>
    </html>
  );
}
