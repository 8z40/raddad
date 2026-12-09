"use client";

import { useRef, useState } from "react";
import { removeLogo, uploadLogo } from "@/lib/actions";
import { DICT, type Lang } from "@/lib/i18n";

const SIZE = 512;

/**
 * Shop logo picker. The image is redrawn in the browser as a 512x512 PNG (centred on white, with a margin,
 * since Google Wallet crops logos to a circle), then sent to the server action.
 */
export default function LogoUpload({ lang, url, shopName }: { lang: Lang; url: string | null; shopName: string }) {
  const t = DICT[lang].card;
  const form = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState(false);

  async function pick(file: File | undefined) {
    if (!file || !form.current || !input.current) return;
    setBad(false);
    setBusy(true);
    try {
      const img = await createImageBitmap(file);
      const c = document.createElement("canvas");
      c.width = c.height = SIZE;
      const g = c.getContext("2d")!;
      g.fillStyle = "#fff";
      g.fillRect(0, 0, SIZE, SIZE);
      const box = SIZE * 0.8; // 10% margin all round
      const k = Math.min(box / img.width, box / img.height);
      const w = img.width * k, h = img.height * k;
      g.imageSmoothingQuality = "high";
      g.drawImage(img, (SIZE - w) / 2, (SIZE - h) / 2, w, h);
      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/png"));
      if (!blob) throw new Error("encode");
      const dt = new DataTransfer();
      dt.items.add(new File([blob], "logo.png", { type: "image/png" }));
      input.current.files = dt.files;
      form.current.requestSubmit();
    } catch {
      setBusy(false);
      setBad(true);
    }
  }

  return (
    <section className="panel" id="logo" style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap", marginBottom: 16 }}>
      <div style={{ width: 72, height: 72, borderRadius: 18, background: "#fff", border: "1px solid var(--line)", display: "grid", placeItems: "center", overflow: "hidden", flex: "none", fontWeight: 700, fontSize: 28 }}>
        {url ? <img src={url} alt="" width={72} height={72} /> : shopName.trim().charAt(0) || "ر"}
      </div>
      <div style={{ flex: "1 1 220px" }}>
        <h2 style={{ fontSize: 18, margin: 0 }}>{t.logoTitle}</h2>
        <p className="small mute" style={{ margin: "4px 0 0" }}>{t.logoHint}</p>
        {bad && <p className="alert bad small" role="alert" style={{ marginTop: 8 }}>{t.errLogo}</p>}
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <form ref={form} action={uploadLogo}>
          <input ref={input} type="file" name="logo" hidden />
          <label className="btn dark" style={{ cursor: busy ? "progress" : "pointer" }} aria-disabled={busy}>
            {busy ? t.logoBusy : url ? t.logoChange : t.logoPick}
            <input type="file" accept="image/png,image/jpeg,image/webp" hidden disabled={busy}
              onChange={(e) => pick(e.target.files?.[0])} />
          </label>
        </form>
        {url && !busy && (
          <form action={removeLogo}><button className="btn ghost" type="submit">{t.logoRemove}</button></form>
        )}
      </div>
    </section>
  );
}
