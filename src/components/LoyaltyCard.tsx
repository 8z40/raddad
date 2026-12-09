import { GiftIcon, Icon } from "@/lib/icons";
import { DICT, type Lang } from "@/lib/i18n";
import { DEFAULT_LOOK, type CardLook } from "@/lib/card-look";

type Props = {
  lang: Lang;
  shopName: string;
  logoUrl?: string | null;
  subtitle?: string;
  color: string;
  accent: string;
  icon: string;
  required: number;
  stamps: number;
  reward: string;
  qrSvg?: string; // trusted SVG generated server-side from our own URL
  look?: CardLook;
};

/** True for a light card colour, where white text would be hard to read. */
function isLight(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const lin = (c: number) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const L = 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  return L > 0.18; // white on it would be under 4.5:1
}

/** The customer's stamp card, as it looks on the web card page and in the preview. */
export default function LoyaltyCard({ lang, shopName, logoUrl, subtitle, color, accent, icon, required, stamps, reward, qrSvg, look = DEFAULT_LOOK }: Props) {
  const t = DICT[lang].cust.card;
  const cols = required <= 6 ? 3 : required <= 12 ? 4 : 5;
  const done = Math.min(stamps, required);
  return (
    <div className={`lcard s-${look.style} p-${look.pattern} sh-${look.shape} f-${look.font}${isLight(color) ? " on-light" : ""}`}
      style={{ backgroundColor: color, ["--card" as string]: color, ["--accent" as string]: accent }}>
      <div className="top">
        <div className="mark" style={{ color }}>{logoUrl ? <img src={logoUrl} alt="" /> : shopName.trim().charAt(0) || "ر"}</div>
        <div className="name">{shopName}<small>{subtitle ?? t.subtitle}</small></div>
        <div className="count">{t.visits}<b>{done}<span>/{required}</span></b></div>
      </div>
      <div className="prog" aria-hidden="true"><i style={{ width: `${(done / required) * 100}%` }} /></div>
      <div className="grid" style={{ ["--cols" as string]: cols }}>
        {Array.from({ length: required }, (_, i) => {
          const last = i === required - 1;
          const on = i < stamps;
          // Each stamp lands at its own small angle, like one pressed by hand (fixed per slot, so it never jumps).
          const tilt = on && !last ? ((i * 37) % 17) - 8 : 0;
          return (
            <div
              key={i}
              className={`st${on ? " on" : ""}${last ? " gift" : ""}`}
              style={{
                // Stamps always take the stamp colour; on the light minimal card the filled gift is the card colour, not white.
                ...(on
                  ? { background: last ? (look.style === "minimal" ? color : "#fff") : accent, color: last ? (look.style === "minimal" ? "#fff" : color) : "#1d2414" }
                  : last ? { borderColor: accent, color: accent } : null),
                ["--tilt" as string]: `${tilt}deg`,
              }}
            >
              {last ? <GiftIcon /> : on ? <Icon name={icon} /> : <span className="n">{i + 1}</span>}
            </div>
          );
        })}
      </div>
      <div className="foot">
        <div className="rw"><span className="rw-l"><GiftIcon size={15} />{t.reward}</span><b>{reward}</b></div>
        {qrSvg && <div className="qr" role="img" aria-label={lang === "en" ? "Card barcode for the cashier to scan" : "باركود البطاقة، يمسحه الكاشير"} dangerouslySetInnerHTML={{ __html: qrSvg }} />}
      </div>
    </div>
  );
}
