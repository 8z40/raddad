"use client";
import { useState } from "react";
import LoyaltyCard from "./LoyaltyCard";
import { STAMP_ICONS, Icon } from "@/lib/icons";
import { saveProgram } from "@/lib/actions";
import { CARD_LANGS, DICT, custLang, type Lang } from "@/lib/i18n";
import { CARD_FONTS, CARD_PATTERNS, CARD_STYLES, FONT_FAMILY, STAMP_SHAPES, lookOf } from "@/lib/card-look";

type Init = {
  shopName: string; color: string; accent: string; visitsRequired: number;
  reward: string; stampIcon: string; cooldownMinutes: number; terms: string; cardLang: string;
  cardStyle: string; pattern: string; stampShape: string; cardFont: string;
};

const COOLDOWNS = [0, 60, 240, 720, 1440];
const PRESETS: [string, string][] = [
  ["#2F3B22", "#D9A441"],
  ["#0B5563", "#F2C14E"],
  ["#5B1F2E", "#E9B872"],
  ["#1d2414", "#ffffff"],
  ["#7A4E2D", "#F3D9A4"],
  ["#14213D", "#E5C07B"],
  ["#0F4C3A", "#E8D8A8"],
  ["#C9B79C", "#5A3E2B"],
  ["#262626", "#C08457"],
  ["#8E5A5A", "#F6E3D4"],
];

/** A row of pill choices posted as one radio group. */
function Pills({ name, label, options, labels, value, onPick, faces }: {
  name: string; label: string; options: readonly string[]; labels: Record<string, string>; value: string; onPick: (v: string) => void;
  faces?: Record<string, string>; // show each choice in its own font
}) {
  return (
    <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
      <legend className="seg-label">{label}</legend>
      <div className="seg">
        {options.map((o) => (
          <label key={o} style={faces?.[o] ? { fontFamily: faces[o], fontSize: 18, padding: "0 8px" } : undefined}><input type="radio" name={name} value={o} checked={value === o} onChange={() => onPick(o)} />{labels[o] ?? o}</label>
        ))}
      </div>
    </fieldset>
  );
}

export default function CardEditor({ init, lang, logoUrl = null }: { init: Init; lang: Lang; logoUrl?: string | null }) {
  const t = DICT[lang].card;
  const [v, setV] = useState(init);
  const set = <K extends keyof Init>(k: K, val: Init[K]) => setV((s) => ({ ...s, [k]: val }));

  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,340px),1fr))", gap: 28, alignItems: "start" }}>
      <form className="form panel" action={saveProgram}>
        <label>{t.shopName}<input name="shopName" dir="auto" value={v.shopName} maxLength={60} onChange={(e) => set("shopName", e.target.value)} required /></label>

        <div className="row2">
          <div className="stepper-field">
            <span id="visits-l" className="stepper-label">{t.visits}</span>
            <div className="stepper" role="group" aria-labelledby="visits-l">
              <button type="button" className="step-btn" aria-label={t.visitsMore} disabled={v.visitsRequired >= 20}
                onClick={() => set("visitsRequired", Math.min(20, v.visitsRequired + 1))}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6v12M6 12h12" /></svg>
              </button>
              <output className="step-val" aria-live="polite">
                <b key={v.visitsRequired}>{v.visitsRequired}</b><small>{t.visitsUnit(v.visitsRequired)}</small>
              </output>
              <button type="button" className="step-btn" aria-label={t.visitsLess} disabled={v.visitsRequired <= 3}
                onClick={() => set("visitsRequired", Math.max(3, v.visitsRequired - 1))}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12" /></svg>
              </button>
              <input type="hidden" name="visitsRequired" value={v.visitsRequired} />
            </div>
          </div>
          <label>{t.cooldown}
            <select name="cooldownMinutes" value={v.cooldownMinutes} onChange={(e) => set("cooldownMinutes", Number(e.target.value))}>
              {COOLDOWNS.map((m) => <option key={m} value={m}>{t.cooldowns[m]}</option>)}
            </select>
          </label>
        </div>

        <label>{t.reward}<input name="reward" dir="auto" value={v.reward} maxLength={60} placeholder={t.rewardPh} onChange={(e) => set("reward", e.target.value)} required /></label>

        <fieldset style={{ border: 0, padding: 0, margin: 0, display: "grid", gap: 12 }}>
          <legend className="seg-label" style={{ fontSize: 18, fontWeight: 700 }}>{t.look}</legend>
          <div className="choices" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(min(100%,150px),1fr))" }}>
            {CARD_STYLES.map((s) => (
              <label key={s} className="choice" style={{ flexDirection: "column", alignItems: "flex-start", gap: 2 }}>
                <input type="radio" name="cardStyle" value={s} checked={v.cardStyle === s} onChange={() => set("cardStyle", s)} />
                <span>{t.styles[s]}</span>
                <small className="mute" style={{ fontWeight: 400, fontSize: 13 }}>{t.styleHints[s]}</small>
              </label>
            ))}
          </div>
          <Pills name="pattern" label={t.pattern} options={CARD_PATTERNS} labels={t.patterns} value={v.pattern} onPick={(x) => set("pattern", x)} />
          <div className="row2">
            <Pills name="stampShape" label={t.shape} options={STAMP_SHAPES} labels={t.shapes} value={v.stampShape} onPick={(x) => set("stampShape", x)} />
            <Pills name="cardFont" label={t.font} options={CARD_FONTS} labels={t.fonts} value={v.cardFont} onPick={(x) => set("cardFont", x)} faces={FONT_FAMILY} />
          </div>
        </fieldset>

        <fieldset style={{ border: 0, padding: 0, margin: 0, display: "grid", gap: 8 }}>
          <legend className="seg-label">{t.icon}</legend>
          <div className="choices" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(min(100%,130px),1fr))" }}>
            {Object.keys(STAMP_ICONS).map((k) => (
              <label key={k} className="choice">
                <input type="radio" name="stampIcon" value={k} checked={v.stampIcon === k} onChange={() => set("stampIcon", k)} />
                <Icon name={k} size={20} />{t.icons[k] ?? k}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset style={{ border: 0, padding: 0, margin: 0, display: "grid", gap: 8 }}>
          <legend className="seg-label">{t.colors}</legend>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {PRESETS.map(([c, a], i) => (
              <button key={c} type="button" className="btn ghost" aria-pressed={v.color.toLowerCase() === c.toLowerCase() && v.accent.toLowerCase() === a.toLowerCase()}
                style={{ minHeight: 44, padding: "0 14px", fontSize: 16 }}
                onClick={() => setV((s) => ({ ...s, color: c, accent: a }))}>
                <span aria-hidden="true" style={{ width: 16, height: 16, borderRadius: 4, background: c, outline: `3px solid ${a}` }} />{t.presets[i]}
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

        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="seg-label">{t.cardLang}</legend>
          <div className="seg">
            {CARD_LANGS.map((l) => (
              <label key={l}><input type="radio" name="cardLang" value={l} checked={v.cardLang === l} onChange={() => set("cardLang", l)} />{t.cardLangs[l]}</label>
            ))}
          </div>
        </fieldset>

        <button className="btn dark block" type="submit">{t.save}</button>
      </form>

      <div className="card-prev" style={{ display: "grid", gap: 12, justifyItems: "center" }}>
        <p className="mute small">{t.preview}</p>
        {(() => {
          const cl = custLang(v.cardLang); // "both" previews the Arabic side
          return (
            <div lang={cl} dir={DICT[cl].dir} style={{ width: "100%", display: "grid", justifyItems: "center" }}>
              <LoyaltyCard lang={cl} look={lookOf(v)} logoUrl={logoUrl} shopName={v.shopName || t.shopPh} color={v.color} accent={v.accent} icon={v.stampIcon}
                required={v.visitsRequired} stamps={Math.min(3, v.visitsRequired - 1)} reward={v.reward || t.reward} />
            </div>
          );
        })()}
      </div>
    </div>
  );
}
