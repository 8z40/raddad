import { GiftIcon, Icon } from "@/lib/icons";
import { DICT, type Lang } from "@/lib/i18n";

type Props = {
  lang: Lang;
  shopName: string;
  subtitle?: string;
  color: string;
  accent: string;
  icon: string;
  required: number;
  stamps: number;
  reward: string;
  qrSvg?: string; // trusted SVG generated server-side from our own URL
};

/** The customer's stamp card, as it looks on the web card page and in the preview. */
export default function LoyaltyCard({ lang, shopName, subtitle, color, accent, icon, required, stamps, reward, qrSvg }: Props) {
  const t = DICT[lang].cust.card;
  const cols = required <= 6 ? 3 : required <= 12 ? 4 : 5;
  return (
    <div className="lcard" style={{ background: color }}>
      <div className="top">
        <div className="mark" style={{ color }}>{shopName.trim().charAt(0) || "ر"}</div>
        <div className="name">{shopName}<small>{subtitle ?? t.subtitle}</small></div>
        <div className="count">{t.visits}<b>{Math.min(stamps, required)}/{required}</b></div>
      </div>
      <div className="grid" style={{ ["--cols" as string]: cols }}>
        {Array.from({ length: required }, (_, i) => {
          const last = i === required - 1;
          const on = i < stamps;
          return (
            <div
              key={i}
              className={`st${on ? " on" : ""}${last ? " gift" : ""}`}
              style={on ? { background: last ? "#fff" : accent, color: last ? color : "#1d2414" } : last ? { borderColor: accent, color: accent } : undefined}
            >
              {last ? <GiftIcon /> : on ? <Icon name={icon} /> : null}
            </div>
          );
        })}
      </div>
      <div className="foot">
        <div className="rw">{t.reward}<b>{reward}</b></div>
        {qrSvg && <div className="qr" dangerouslySetInnerHTML={{ __html: qrSvg }} />}
      </div>
    </div>
  );
}
