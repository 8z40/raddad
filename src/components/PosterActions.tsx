"use client";

// "Print poster" opens a small menu: print now, or download an A4 PDF.
// The PDF is made in the browser with no library: the poster is drawn on a canvas (the browser shapes
// Arabic text itself), saved as a JPEG, and wrapped in a one-page PDF written by hand below.
import { useEffect, useRef, useState } from "react";

export type PosterData = {
  lang: "ar" | "en";
  shopName: string;
  h1: string;
  h2: string;
  second: string | null; // English headline under the Arabic one when the card is in both languages
  deal: string;
  foot: string;
  secondFoot: string | null;
  url: string;
  color: string;
  accent: string;
  qrSvg: string;
  fileName: string;
};

type Labels = { print: string; printNow: string; pdf: string; busy: string; failed: string };

const W = 1240, H = 1754; // A4 at 150 dpi

export default function PosterActions({ labels, data }: { labels: Labels; data: PosterData }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  // close on outside click or Escape
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [open]);

  async function download() {
    setBusy(true); setErr(false);
    try {
      const jpeg = await drawPoster(data);
      const blob = new Blob([pdfWithImage(jpeg, W, H)], { type: "application/pdf" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = data.fileName;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
      setOpen(false);
    } catch {
      setErr(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div ref={box} className="menuwrap">
      <button className="btn dark" type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {labels.print}
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"
          style={{ transition: "rotate .25s", rotate: open ? "180deg" : "0deg" }}><path d="M4 6l4 4 4-4" /></svg>
      </button>
      {open && (
        <div className="menu" role="menu">
          <button type="button" role="menuitem" onClick={() => { setOpen(false); setTimeout(() => window.print(), 50); }}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 9V3h10v6M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2M7 14h10v7H7z" /></svg>
            {labels.printNow}
          </button>
          <button type="button" role="menuitem" onClick={download} disabled={busy}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m0 0l-5-5m5 5l5-5M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" /></svg>
            {busy ? labels.busy : labels.pdf}
          </button>
          {err && <p className="small" role="alert" style={{ color: "var(--bad)", padding: "4px 12px" }}>{labels.failed}</p>}
        </div>
      )}
    </div>
  );
}

/* ---------- drawing ---------- */

async function drawPoster(d: PosterData): Promise<Uint8Array> {
  const family = getComputedStyle(document.body).fontFamily;
  await Promise.all([document.fonts.load(`700 80px ${family}`), document.fonts.load(`400 40px ${family}`), document.fonts.load(`600 40px ${family}`)]);
  await document.fonts.ready;

  const cv = document.createElement("canvas");
  cv.width = W; cv.height = H;
  const g = cv.getContext("2d");
  if (!g) throw new Error("no canvas");
  const rtl = d.lang === "ar";
  const font = (w: number, px: number) => `${w} ${px}px ${family}`;
  const cx = W / 2;


  const img = await svgImage(d.qrSvg);
  const M = 70;
  const dir = rtl ? "rtl" : "ltr";
  const text = (s: string, y: number, f: string, color: string, dir: "rtl" | "ltr", maxW = W - 2 * M - 120, lh = 1.25) => {
    g.font = f; g.fillStyle = color; g.direction = dir;
    const px = Number(/(\d+)px/.exec(f)?.[1] ?? 40);
    const lines = wrap(g, s, maxW);
    lines.forEach((ln, i) => g.fillText(ln, cx, y + i * px * lh));
    return y + (lines.length - 1) * px * lh;
  };

  // Drawn twice: once to measure how tall the content is, then centred on the card.
  const layout = (top: number) => {
    // white page, then the poster card with a margin so home printers don't cut it
    g.fillStyle = "#fff"; g.fillRect(0, 0, W, H);
    g.fillStyle = d.color; round(g, M, M, W - 2 * M, H - 2 * M, 56); g.fill();
    g.textAlign = "center"; g.textBaseline = "alphabetic";

    let y = top;
    y = text(d.shopName, y, font(500, 44), "rgba(255,255,255,.9)", dir) + 120;
    y = text(d.h1, y, font(700, 92), "#fff", dir, undefined, 1.2) + 110;
    y = text(d.h2, y, font(700, 92), "#fff", dir, undefined, 1.2);
    if (d.second) y = text(d.second, y + 80, font(600, 46), "rgba(255,255,255,.9)", "ltr");

    // QR on a white rounded square
    const Q = 640, qy = y + 70;
    g.fillStyle = "#fff"; round(g, cx - Q / 2, qy, Q, Q, 40); g.fill();
    g.drawImage(img, cx - Q / 2 + 36, qy + 36, Q - 72, Q - 72);
    y = qy + Q + 110;

    // the deal on an accent pill
    g.font = font(700, 50); g.direction = dir;
    const dealW = Math.min(W - 2 * M - 80, g.measureText(d.deal).width + 110);
    g.fillStyle = d.accent; round(g, cx - dealW / 2, y - 64, dealW, 96, 48); g.fill();
    text(d.deal, y, font(700, 50), "#1d2414", dir, dealW - 60);
    y += 110;

    y = text(d.foot, y, font(400, 34), "rgba(255,255,255,.88)", dir);
    if (d.secondFoot) y = text(d.secondFoot, y + 54, font(400, 30), "rgba(255,255,255,.82)", "ltr");
    y = text(d.url, y + 70, font(400, 28), "rgba(255,255,255,.72)", "ltr");
    return y;
  };
  const first = M + 150;
  const used = layout(first) - first + 44; // + the first line's height above its baseline
  layout(Math.max(M + 110, (H - used) / 2 + 30));

  const url = cv.toDataURL("image/jpeg", 0.92);
  const bin = atob(url.slice(url.indexOf(",") + 1));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function round(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath(); g.roundRect(x, y, w, h, r);
}

function wrap(g: CanvasRenderingContext2D, s: string, maxW: number) {
  const words = s.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (cur && g.measureText(next).width > maxW) { lines.push(cur); cur = w; } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [""];
}

function svgImage(svg: string): Promise<HTMLImageElement> {
  return new Promise((ok, bad) => {
    const src = svg.includes("xmlns=") ? svg : svg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = bad;
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(src);
  });
}

/* ---------- a one-page A4 PDF holding one JPEG ---------- */

function pdfWithImage(jpeg: Uint8Array, w: number, h: number): Uint8Array<ArrayBuffer> {
  const enc = new TextEncoder();
  const PW = 595.28, PH = 841.89; // A4 in points
  const content = `q ${PW} 0 0 ${PH} 0 0 cm /Im0 Do Q`;
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let len = 0;
  const push = (p: Uint8Array | string) => { const b = typeof p === "string" ? enc.encode(p) : p; parts.push(b); len += b.length; };
  const obj = (n: number, body: string) => { offsets[n] = len; push(`${n} 0 obj\n${body}\nendobj\n`); };

  push("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  obj(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
  offsets[4] = len;
  push(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`);
  push(jpeg);
  push("\nendstream\nendobj\n");
  obj(5, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);

  const xref = len;
  let table = `xref\n0 6\n0000000000 65535 f \n`;
  for (let n = 1; n <= 5; n++) table += `${String(offsets[n]).padStart(10, "0")} 00000 n \n`;
  push(table + `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);

  const out = new Uint8Array(new ArrayBuffer(len));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
