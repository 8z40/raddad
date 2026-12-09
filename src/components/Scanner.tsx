"use client";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import jsQR from "jsqr";
import { addStamp, lookupCard, redeemReward, searchCards, undoScan, type CardMatch, type ScanResult } from "@/lib/actions";
import { DICT, type Lang } from "@/lib/i18n";

type BarcodeDetectorLike = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> };
declare global { interface Window { BarcodeDetector?: new (o: { formats: string[] }) => BarcodeDetectorLike } }

export default function Scanner({ lang, initial }: { lang: Lang; initial?: string }) {
  const t = DICT[lang].scan;
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [camOn, setCamOn] = useState(false);
  const [camErr, setCamErr] = useState("");
  const [code, setCode] = useState(""); // what the cashier typed: never overwritten with a card code
  const [token, setToken] = useState(""); // the card or text last looked up; stamp/redeem act on it
  const resultBox = useRef<HTMLElement>(null);
  const [res, setRes] = useState<ScanResult | null>(null);
  const [matches, setMatches] = useState<CardMatch[] | null>(null); // several customers matched a typed name/number
  const [confirming, setConfirming] = useState(false); // redeem asks once before it resets the card
  const [pending, start] = useTransition();
  const busy = useRef(false);

  const stopCam = useCallback(() => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    setCamOn(false);
  }, []);

  // A card code or link first; if no card has it, the same text is tried as a customer name or phone digits.
  const lookup = useCallback((raw: string) => {
    if (!raw.trim()) return;
    setToken(raw); setMatches(null); setConfirming(false);
    start(async () => {
      const r = await lookupCard(raw);
      if (!r.ok && r.error === "notYours") {
        const s = await searchCards(raw);
        if (s.ok && s.matches.length === 1) { setToken(s.matches[0].token); setRes(await lookupCard(s.matches[0].token)); return; }
        if (s.ok && s.matches.length > 1) { setMatches(s.matches); setRes(null); return; }
      }
      setRes(r);
    });
  }, []);

  // Opened from a customer row ("open in scanner"): look that card up straight away.
  useEffect(() => { if (initial) lookup(initial); }, [initial, lookup]);

  // Read frames until a QR is found.
  useEffect(() => {
    if (!camOn) return;
    let raf = 0;
    let alive = true;
    const detector = window.BarcodeDetector ? new window.BarcodeDetector({ formats: ["qr_code"] }) : null;
    const tick = async () => {
      if (!alive) return;
      const v = video.current, c = canvas.current;
      if (v && c && v.readyState >= 2 && !busy.current) {
        busy.current = true;
        try {
          let text = "";
          if (detector) {
            const found = await detector.detect(v);
            text = found[0]?.rawValue ?? "";
          } else {
            c.width = v.videoWidth; c.height = v.videoHeight;
            const ctx = c.getContext("2d", { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(v, 0, 0);
              text = jsQR(ctx.getImageData(0, 0, c.width, c.height).data, c.width, c.height)?.data ?? "";
            }
          }
          if (text) { stopCam(); lookup(text); return; }
        } catch { /* keep scanning */ } finally { busy.current = false; }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { alive = false; cancelAnimationFrame(raf); };
  }, [camOn, lookup, stopCam]);

  useEffect(() => stopCam, [stopCam]);

  async function startCam() {
    setCamErr(""); setRes(null);
    // Browsers only allow the camera on https (or localhost). On plain http the API is missing entirely.
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) { setCamErr(t.camInsecure); return; }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      stream.current = s;
      setCamOn(true);
      requestAnimationFrame(() => { if (video.current) { video.current.srcObject = s; video.current.play().catch(() => {}); } });
    } catch {
      setCamErr(t.camErr);
    }
  }

  const act = (fn: (raw: string) => Promise<ScanResult>) => { setConfirming(false); start(async () => setRes(await fn(token))); };
  const undo = (id: string) => start(async () => setRes(await undoScan(id)));
  const reset = () => { setRes(null); setCode(""); setToken(""); setMatches(null); setConfirming(false); };

  // On a phone the result sits below the camera box, under the bottom tab bar: bring it into view
  // as soon as there is something to act on, so the stamp/redeem buttons are on screen.
  useEffect(() => {
    if (pending || (!res && !matches) || !resultBox.current) return;
    if (!window.matchMedia("(max-width: 820px)").matches) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    resultBox.current.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
  }, [res, matches, pending]);
  const ok = res && res.ok ? res : null;

  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,320px),1fr))", gap: 24, alignItems: "start" }}>
      <section className="panel" style={{ display: "grid", gap: 14 }}>
        <div style={{ position: "relative", aspectRatio: "1", background: "#1d2414", borderRadius: 16, overflow: "hidden", display: "grid", placeItems: "center" }}>
          <video ref={video} playsInline muted style={{ width: "100%", height: "100%", objectFit: "cover", display: camOn ? "block" : "none" }} />
          {!camOn && <p style={{ color: "#cfd5bd", padding: 20, textAlign: "center" }}>{t.camHint}</p>}
          {camOn && <div aria-hidden style={{ position: "absolute", inset: "18%", border: "3px solid var(--gold)", borderRadius: 16 }} />}
          <canvas ref={canvas} hidden />
        </div>
        {camOn
          ? <button className="btn ghost block" type="button" onClick={stopCam}>{t.camStop}</button>
          : <button className="btn block big" type="button" onClick={startCam}>{t.camOpen}</button>}
        {camErr && <p className="alert bad" role="alert">{camErr}</p>}
        <form onSubmit={(e) => { e.preventDefault(); lookup(code); }} style={{ display: "flex", gap: 8 }}>
          <label style={{ flex: 1 }}>
            <span className="small mute">{t.orType}</span>
            <input value={code} onChange={(e) => setCode(e.target.value)} dir="auto" placeholder={t.codePh} />
          </label>
          <button className="btn dark" type="submit" style={{ alignSelf: "end" }} disabled={pending}>{t.find}</button>
        </form>
      </section>

      <section ref={resultBox} className="panel" aria-live="polite" style={{ display: "grid", gap: 14, minHeight: 260, alignContent: "start", scrollMarginTop: 76 }}>
        {pending && <p className="mute">{t.wait}</p>}
        {!pending && !res && !matches && <p className="mute">{t.idle}</p>}
        {!pending && !res && matches && (
          <>
            <p className="mute">{t.pick}</p>
            <div style={{ display: "grid", gap: 8 }}>
              {matches.map((c) => (
                <button key={c.token} type="button" className="btn ghost block" style={{ justifyContent: "space-between", fontSize: 17 }} onClick={() => lookup(c.token)}>
                  <span>{c.name} <span className="mute small" dir="ltr">••{c.phoneEnd}</span></span>
                  <span className="mute small" dir="ltr">{c.stamps} / {c.required}</span>
                </button>
              ))}
            </div>
          </>
        )}
        {!pending && res && !res.ok && (
          <>
            <p className="alert bad" role="alert">{res.error === "cooldown" ? t.cooldown(res.minutes ?? 1) : res.error === "notYours" && !/^[A-Za-z0-9_-]{8,}$|\/c\//.test(token.trim()) ? t.none : t.errors[res.error]}</p>
            <button className="btn ghost" type="button" onClick={reset}>{t.another}</button>
          </>
        )}
        {!pending && ok && (
          <>
            {ok.action === "stamped" && <p className="alert ok">{t.stamped}</p>}
            {ok.action === "redeemed" && <p className="alert ok">{t.redeemed}</p>}
            {ok.action === "undone" && <p className="alert ok">{t.undone}</p>}
            <h2>{ok.customer}</h2>
            <p style={{ fontSize: 40, fontWeight: 700, lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>
              {ok.stamps}<span className="mute" style={{ fontSize: 22 }}> / {ok.required}</span>
            </p>
            <div style={{ height: 12, background: "var(--line)", borderRadius: 99, overflow: "hidden" }}>
              <div style={{ height: "100%", width: `${Math.min(100, (ok.stamps / ok.required) * 100)}%`, background: "var(--gold)" }} />
            </div>
            {ok.rewardReady ? (
              <>
                <p className="alert ok">{t.full(ok.reward)}</p>
                {ok.action !== "redeemed" && (confirming ? (
                  <div className="panel" style={{ display: "grid", gap: 10, borderColor: "var(--gold)" }}>
                    <p style={{ fontWeight: 600 }}>{t.confirmRedeem(ok.reward, ok.customer)}</p>
                    <div className="row2">
                      <button className="btn dark block" type="button" onClick={() => act(redeemReward)}>{t.yesRedeem}</button>
                      <button className="btn ghost block" type="button" onClick={() => setConfirming(false)}>{t.cancel}</button>
                    </div>
                  </div>
                ) : <button className="btn dark block big" type="button" onClick={() => setConfirming(true)}>{t.redeem}</button>)}
              </>
            ) : ok.action === "lookup" || ok.action === "undone" ? (
              ok.cooldownLeftMin > 0
                ? <p className="alert bad">{t.cooldown(ok.cooldownLeftMin)}</p>
                : <button className="btn block big" type="button" onClick={() => act(addStamp)}>{t.stamp}</button>
            ) : (
              <p className="mute">{t.left(ok.required - ok.stamps, ok.reward)}</p>
            )}
            {(ok.action === "stamped" || ok.action === "redeemed") && ok.lastEventId && (
              <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <button className="btn ghost" type="button" onClick={() => undo(ok.lastEventId!)}>↶ {t.undo}</button>
                <span className="mute small">{t.undoHint}</span>
              </div>
            )}
            <button className="btn ghost block" type="button" onClick={() => { reset(); startCam(); }}>{t.next}</button>
          </>
        )}
      </section>
    </div>
  );
}
