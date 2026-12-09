import Scanner from "@/components/Scanner";
import { getT, titleOf } from "@/lib/lang";

export const generateMetadata = () => titleOf("scan");

export default async function ScanPage({ searchParams }: PageProps<"/dashboard/scan">) {
  const { hello, c } = await searchParams;
  const { lang, t } = await getT();
  return (
    <>
      {hello && <p className="alert ok">{t.scan.hello}</p>}
      <div className="head">
        <div><h1>{t.scan.title}</h1><p className="mute">{t.scan.lead}</p></div>
      </div>
      <Scanner lang={lang} initial={typeof c === "string" ? c.slice(0, 60) : undefined} />
    </>
  );
}
