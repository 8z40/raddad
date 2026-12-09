"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { removeLogo, uploadLogo } from "@/lib/actions";
import { DICT, type Lang } from "@/lib/i18n";

const OUT = 512; // saved PNG size
const VIEW = 260; // editor canvas size (CSS px)
const MINI = 96; // Google Wallet circle preview
const ZOOM_MIN = 0.4;
const ZOOM_MAX = 4;

type Bg = "white" | "card" | "custom";
type Edit = { zoom: number; x: number; y: number; rot: number; bg: Bg; custom: string };
const START: Edit = { zoom: 1, x: 0, y: 0, rot: 0, bg: "white", custom: "#ffffff" };

/**
 * Draw the logo on a square canvas of `size` px. x/y are offsets as a fraction of the size, so the
 * editor (260px), the circle preview and the saved file (512px) all show exactly the same framing.
 * At zoom 1 the image fits inside 80% of the square: Google Wallet crops logos to a circle.
 */
function paint(g: CanvasRenderingContext2D, size: number, img: ImageBitmap, e: Edit, cardColor: string) {
  g.save();
  g.clearRect(0, 0, size, size);
  g.fillStyle = e.bg === "card" ? cardColor : e.bg === "custom" ? e.custom : "#ffffff";
  g.fillRect(0, 0, size, size);
  const turned = e.rot % 180 !== 0;
  const iw = turned ? img.height : img.width, ih = turned ? img.width : img.height;
  const k = Math.min((size * 0.8) / iw, (size * 0.8) / ih) * e.zoom;
  g.translate(size / 2 + e.x * size, size / 2 + e.y * size);
  g.rotate((e.rot * Math.PI) / 180);
  g.imageSmoothingQuality = "high";
  g.drawImage(img, (-img.width * k) / 2, (-img.height * k) / 2, img.width * k, img.height * k);
  g.restore();
}

function sharpCanvas(c: HTMLCanvasElement | null, css: number) {
  if (!c) return null;
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  if (c.width !== css * dpr) c.width = c.height = css * dpr;
  const g = c.getContext("2d");
  g?.setTransform(dpr, 0, 0, dpr, 0, 0);
  return g;
}

export default function LogoUpload({ lang, url, shopName, cardColor }: { lang: Lang; url: string | null; shopName: string; cardColor: string }) {
  const t = DICT[lang].card;
  const form = useRef<HTMLFormElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const big = useRef<HTMLCanvasElement>(null);
  const mini = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const [img, setImg] = useState<ImageBitmap | null>(null);
  const [e, setE] = useState<Edit>(START);
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState(false);

  // Repaint both previews on every change.
  useEffect(() => {
    if (!img) return;
    const g1 = sharpCanvas(big.current, VIEW), g2 = sharpCanvas(mini.current, MINI);
    if (g1) paint(g1, VIEW, img, e, cardColor);
    if (g2) paint(g2, MINI, img, e, cardColor);
  }, [img, e, cardColor]);

  async function open(file: File | undefined) {
    if (picker.current) picker.current.value = ""; // picking the same file again still fires change
    if (!file) return;
    setBad(false);
    try {
      const bmp = await createImageBitmap(file);
      setImg(bmp);
      setE(START);
      dialog.current?.showModal();
    } catch {
      setBad(true);
    }
  }

  const close = useCallback(() => {
    dialog.current?.close();
    setImg(null);
  }, []);

  async function save() {
    if (!img || !form.current || !fileInput.current) return;
    setBusy(true);
    try {
      const c = document.createElement("canvas");
      c.width = c.height = OUT;
      paint(c.getContext("2d")!, OUT, img, e, cardColor);
      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/png"));
      if (!blob) throw new Error("encode");
      const dt = new DataTransfer();
      dt.items.add(new File([blob], "logo.png", { type: "image/png" }));
      fileInput.current.files = dt.files;
      dialog.current?.close();
      form.current.requestSubmit();
    } catch {
      setBusy(false);
      setBad(true);
    }
  }

  const set = (p: Partial<Edit>) => setE((v) => ({ ...v, ...p }));
  const clampZoom = (z: number) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z));

  // Drag to move (mouse, finger or pen). Offsets are kept within the square so the logo can't be lost.
  const onDown = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    ev.currentTarget.setPointerCapture(ev.pointerId);
    drag.current = { id: ev.pointerId, x: ev.clientX, y: ev.clientY };
  };
  const onMove = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    const d = drag.current;
    if (!d || d.id !== ev.pointerId) return;
    const dx = (ev.clientX - d.x) / VIEW, dy = (ev.clientY - d.y) / VIEW;
    drag.current = { ...d, x: ev.clientX, y: ev.clientY };
    setE((v) => ({ ...v, x: Math.max(-0.5, Math.min(0.5, v.x + dx)), y: Math.max(-0.5, Math.min(0.5, v.y + dy)) }));
  };
  const onUp = () => { drag.current = null; };
  const onWheel = (ev: React.WheelEvent) => set({ zoom: clampZoom(e.zoom * (ev.deltaY < 0 ? 1.08 : 1 / 1.08)) });
  // Arrow keys move, +/- zoom: the editor works without a pointer too.
  const onKey = (ev: React.KeyboardEvent) => {
    const step = 0.02;
    const map: Record<string, Partial<Edit>> = {
      ArrowLeft: { x: Math.max(-0.5, e.x - step) }, ArrowRight: { x: Math.min(0.5, e.x + step) },
      ArrowUp: { y: Math.max(-0.5, e.y - step) }, ArrowDown: { y: Math.min(0.5, e.y + step) },
      "+": { zoom: clampZoom(e.zoom * 1.1) }, "=": { zoom: clampZoom(e.zoom * 1.1) }, "-": { zoom: clampZoom(e.zoom / 1.1) },
    };
    if (map[ev.key]) { ev.preventDefault(); set(map[ev.key]); }
  };

  const bgBtn = (b: Bg, label: string, swatch: string) => (
    <button type="button" className="btn ghost ed-btn ed-swatch" aria-pressed={e.bg === b} onClick={() => set({ bg: b })}>
      <span aria-hidden="true" className="sw" style={{ background: swatch }} />{label}
    </button>
  );

  return (
    <section className="panel" id="logo" style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap", marginBottom: 16 }}>
      <div style={{ width: 72, height: 72, borderRadius: 18, background: "#fff", border: "1px solid var(--line)", display: "grid", placeItems: "center", overflow: "hidden", flex: "none", fontWeight: 700, fontSize: 28 }}>
        {url ? <img src={url} alt="" width={72} height={72} /> : shopName.trim().charAt(0) || "ر"}
      </div>
      <div style={{ flex: "1 1 220px" }}>
        <h2 style={{ fontSize: 21, margin: 0 }}>{t.logoTitle}</h2>
        <p className="mute" style={{ margin: "6px 0 0", fontSize: 16, lineHeight: 1.7 }}>{t.logoHint}</p>
        {bad && <p className="alert bad small" role="alert" style={{ marginTop: 8 }}>{t.errLogo}</p>}
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <form ref={form} action={uploadLogo}>
          <input ref={fileInput} type="file" name="logo" hidden />
          <label className="btn dark" style={{ cursor: busy ? "progress" : "pointer" }} aria-disabled={busy}>
            {busy ? t.logoBusy : url ? t.logoChange : t.logoPick}
            <input ref={picker} type="file" accept="image/png,image/jpeg,image/webp" hidden disabled={busy}
              onChange={(ev) => open(ev.target.files?.[0])} />
          </label>
        </form>
        {url && !busy && (
          <form action={removeLogo}><button className="btn ghost" type="submit">{t.logoRemove}</button></form>
        )}
      </div>

      <dialog ref={dialog} onClose={() => setImg(null)} aria-labelledby="logo-ed-title" className="logo-ed">
        <div className="ed-body">
          <header>
            <h2 id="logo-ed-title">{t.logoEdit}</h2>
            <p className="ed-lead">{t.logoEditLead}</p>
          </header>

          <div className="ed-previews">
            <figure>
              <canvas ref={big} tabIndex={0} aria-label={t.logoDragHint}
                onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onWheel={onWheel} onKeyDown={onKey}
                style={{ width: VIEW, height: VIEW }} className="ed-big" />
              <figcaption>{t.logoOnCard}</figcaption>
            </figure>
            <figure>
              <canvas ref={mini} aria-hidden="true" style={{ width: MINI, height: MINI }} className="ed-mini" />
              <figcaption>{t.logoInWallet}</figcaption>
            </figure>
          </div>
          <p className="ed-hint">{t.logoDragHint}</p>

          <div>
            <label className="ed-title" htmlFor="logo-zoom">{t.logoZoom}</label>
            <div className="ed-zoom">
              <span aria-hidden="true">{t.logoSmaller}</span>
              <input id="logo-zoom" type="range" min={ZOOM_MIN} max={ZOOM_MAX} step={0.01} value={e.zoom}
                onChange={(ev) => set({ zoom: Number(ev.target.value) })} />
              <span aria-hidden="true">{t.logoBigger}</span>
            </div>
          </div>

          <div>
            <span className="ed-title" id="logo-bg">{t.logoBg}</span>
            <div className="ed-row" role="group" aria-labelledby="logo-bg">
              {bgBtn("white", t.logoBgWhite, "#fff")}
              {bgBtn("card", t.logoBgCard, cardColor)}
              {bgBtn("custom", t.logoBgCustom, e.custom)}
              {e.bg === "custom" && (
                <input type="color" aria-label={t.logoBgCustom} value={e.custom} onChange={(ev) => set({ custom: ev.target.value })} className="ed-color" />
              )}
            </div>
          </div>

          <div className="ed-row">
            <button type="button" className="btn ghost ed-btn" onClick={() => set({ rot: (e.rot + 90) % 360 })}>
              <span aria-hidden="true" style={{ fontSize: 20 }}>↻</span>{t.logoRotate}</button>
            <button type="button" className="btn ghost ed-btn" onClick={() => setE((v) => ({ ...START, bg: v.bg, custom: v.custom }))}>{t.logoReset}</button>
          </div>

          <footer className="ed-actions">
            <button type="button" className="btn ghost" onClick={close}>{t.logoCancel}</button>
            <button type="button" className="btn dark" onClick={save} disabled={!img || busy}>{t.logoSave}</button>
          </footer>
        </div>
      </dialog>
    </section>
  );
}
