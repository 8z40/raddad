"use client";
import { useState } from "react";
import LoyaltyCard from "./LoyaltyCard";
import { STAMP_ICONS, Icon } from "@/lib/icons";
import { saveProgram } from "@/lib/actions";
import { CARD_LANGS, DICT, custLang, type Lang } from "@/lib/i18n";

type Init = {
  shopName: string; color: string; accent: string; visitsRequired: number;
  reward: string; stampIcon: string; cooldownMinutes: number; terms: string; cardLang: string;
};

const COOLDOWNS = [0, 60, 240, 720, 1440];
const PRESETS: [string, string][] = [
  ["#2F3B22", "#D9A441"],
  ["#0B5563", "#F2C14E"],
  ["#5B1F2E", "#E9B872"],
  ["#1d2414", "#ffffff"],
  ["#7A4E2D", "#F3D9A4"],
];

export default function CardEditor({ init, lang }: { init: Init; lang: Lang }) {
  const t = DICT[lang].card;
  const [v, setV] = useState(init);
  const set = <K extends keyof Init>(k: K, val: Init[K]) => setV((s) => ({ ...s, [k]: val }));

  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,340px),1fr))", gap: 28, alignItems: "start" }}>
      <form className="form panel" action={saveProgram}>
        <label>{t.shopName}<input name="shopName" dir="auto" value={v.shopName} maxLength={60} onChange={(e) => set("shopName", e.target.value)} required /></label>

        <div className="row2">
          <label>{t.visits}
            <input name="visitsRequired" type="number" min={3} max={20} value={v.visitsRequired}
              onChange={(e) => set("visitsRequired", Math.max(3, Math.min(20, Number(e.target.value) || 3)))} />
          </label>
          <label>{t.cooldown}
            <select name="cooldownMinutes" value={v.cooldownMinutes} onChange={(e) => set("cooldownMinutes", Number(e.target.value))}>
              {COOLDOWNS.map((m) => <option key={m} value={m}>{t.cooldowns[m]}</option>)}
            </select>
          </label>
        </div>

        <label>{t.reward}<input name="reward" dir="auto" value={v.reward} maxLength={60} placeholder={t.rewardPh} onChange={(e) => set("reward", e.target.value)} required /></label>

        <fieldset style={{ border: 0, padding: 0, margin: 0, display: "grid", gap: 8 }}>
          <legend style={{ fontWeight: 600, fontSize: 15, marginBottom: 6 }}>{t.icon}</legend>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {Object.keys(STAMP_ICONS).map((k) => (
              <label key={k} style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 6, padding: "8px 12px", borderRadius: 999, cursor: "pointer", fontWeight: 500,
                border: `1.5px solid ${v.stampIcon === k ? "var(--olive)" : "var(--line)"}`, background: v.stampIcon === k ? "#eef0e6" : "#fff" }}>
                <input type="radio" name="stampIcon" value={k} checked={v.stampIcon === k} onChange={() => set("stampIcon", k)} style={{ width: 16, minHeight: 16, height: 16, accentColor: "var(--olive)" }} />
                <Icon name={k} size={18} />{t.icons[k] ?? k}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset style={{ border: 0, padding: 0, margin: 0, display: "grid", gap: 8 }}>
          <legend style={{ fontWeight: 600, fontSize: 15, marginBottom: 6 }}>{t.colors}</legend>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {PRESETS.map(([c, a], i) => (
              <button key={c} type="button" className="btn ghost" style={{ minHeight: 40, padding: "0 12px", fontSize: 14 }}
                onClick={() => setV((s) => ({ ...s, color: c, accent: a }))}>
                <span style={{ width: 16, height: 16, borderRadius: 4, background: c, outline: `3px solid ${a}` }} />{t.presets[i]}
              </button>
            ))}
          </div>
          <div className="row2">
            <label>{t.cardColor}<input type="color" name="color" value={v.color} onChange={(e) => set("color", e.target.value)} /></label>
            <label>{t.stampColor}<input type="color" name="accent" value={v.accent} onChange={(e) => set("accent", e.target.value)} /></label>
          </div>
        </fieldset>

        <label>{t.terms}
          <textarea name="terms" dir="auto" maxLength={300} value={v.terms} placeholder={t.termsPh} onChange={(e) => set("terms", e.target.value)} />
        </label>

        <label>{t.cardLang}
          <select name="cardLang" value={v.cardLang} onChange={(e) => set("cardLang", e.target.value)}>
            {CARD_LANGS.map((l) => <option key={l} value={l}>{t.cardLangs[l]}</option>)}
          </select>
        </label>

        <button className="btn dark block" type="submit">{t.save}</button>
      </form>

      <div style={{ display: "grid", gap: 12, justifyItems: "center", position: "sticky", top: 20 }}>
        <p className="mute small">{t.preview}</p>
        {(() => {
          const cl = custLang(v.cardLang); // "both" previews the Arabic side
          return (
            <div lang={cl} dir={DICT[cl].dir} style={{ width: "100%", display: "grid", justifyItems: "center" }}>
              <LoyaltyCard lang={cl} shopName={v.shopName || t.shopPh} color={v.color} accent={v.accent} icon={v.stampIcon}
                required={v.visitsRequired} stamps={Math.min(3, v.visitsRequired - 1)} reward={v.reward || t.reward} />
            </div>
          );
        })()}
      </div>
    </div>
  );
}
