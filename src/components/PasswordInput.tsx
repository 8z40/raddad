"use client";

// A password field with an eye button that shows or hides what was typed.
// The wrapper is LTR like the field itself, so the button sits on the right, away from where typing starts.
//
// Motion: the real <input type="password"> stays underneath (password managers, screen readers and the form all
// see a normal password field); its own bullets are made transparent and we draw ours on top, so that
//  - each new character shows for a moment, then turns into a dot
//  - state "wrong": the field shakes (pulse changes → shake again) and clears
//  - state "ok": the dots gather in the middle and become a check mark
import { useEffect, useLayoutEffect, useRef, useState, type InputHTMLAttributes } from "react";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  show: string;
  hide: string;
  state?: "wrong" | "ok" | null;
  /** change it to play the state again (e.g. a second wrong try) */
  pulse?: number | string;
};

const PEEK_MS = 450;

export default function PasswordInput({ show, hide, state = null, pulse, onChange, ...input }: Props) {
  const [visible, setVisible] = useState(false);
  const [len, setLen] = useState(0);
  const [peek, setPeek] = useState<{ i: number; ch: string } | null>(null);
  const [cell, setCell] = useState(10);
  const [shaking, setShaking] = useState(false);
  const [retyped, setRetyped] = useState(false); // typing again after a wrong try drops the red look
  const [scroll, setScroll] = useState(0);
  const [mid, setMid] = useState(80);
  const [box, setBox] = useState({ l: 15, r: 54 });
  const ref = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Width of one native bullet in the field's font, so our dots sit exactly where the caret expects them.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const g = document.createElement("canvas").getContext("2d");
    if (!g) return;
    const cs = getComputedStyle(el);
    g.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    // letter-spacing (set in CSS while masked) is part of each bullet's step
    const w = g.measureText("•").width + (parseFloat(cs.letterSpacing) || 0);
    if (w > 0) setCell(w);
    // the middle of the whole field, measured from where the text starts: the ok state gathers the dots there,
    // on the same spot as the check mark
    const pad = parseFloat(cs.paddingLeft) || 0, padR = parseFloat(cs.paddingRight) || 0;
    const l = pad + (parseFloat(cs.borderLeftWidth) || 0);
    setBox({ l, r: padR + (parseFloat(cs.borderRightWidth) || 0) });
    const ro = new ResizeObserver(() => setMid(el.offsetWidth / 2 - l));
    ro.observe(el);
    // a value filled before React saw it (back button, password manager) still gets its dots
    if (el.value) setLen(el.value.length);
    return () => ro.disconnect();
  }, []);

  // Wrong: shake (once per pulse) and clear what was typed.
  useEffect(() => {
    if (state !== "wrong") return;
    const el = ref.current;
    if (el) { el.value = ""; setLen(0); setPeek(null); }
    setShaking(false);
    setRetyped(false);
    const r = requestAnimationFrame(() => setShaking(true));
    const t = setTimeout(() => setShaking(false), 600);
    return () => { cancelAnimationFrame(r); clearTimeout(t); };
  }, [state, pulse]);

  // Right: every character becomes a dot before they gather.
  useEffect(() => {
    if (state === "ok") { clearTimeout(timer.current); setPeek(null); }
  }, [state]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const masked = !visible;
  const ok = state === "ok";

  return (
    <span className={`pw${masked ? " masked" : ""}${shaking ? " pw-shake" : ""}${state === "wrong" && !retyped ? " pw-bad" : ""}${ok ? " pw-ok" : ""}`} dir="ltr">
      <input {...input} ref={ref} type={visible ? "text" : "password"} dir="ltr" autoCapitalize="none" autoCorrect="off" spellCheck={false}
        aria-invalid={(state === "wrong" && !retyped) || undefined}
        onChange={(e) => {
          const v = e.target.value;
          if (v.length > len && masked) {
            setPeek({ i: v.length - 1, ch: v[v.length - 1] });
            clearTimeout(timer.current);
            timer.current = setTimeout(() => setPeek(null), PEEK_MS);
          } else setPeek(null);
          setLen(v.length);
          setRetyped(true);
          setScroll(e.target.scrollLeft);
          onChange?.(e);
        }}
        onFocus={(e) => setLen(e.currentTarget.value.length)}
        onScroll={(e) => setScroll(e.currentTarget.scrollLeft)}
        onKeyUp={(e) => setScroll(e.currentTarget.scrollLeft)} />
      {masked && (
        <span className="pw-dots" aria-hidden="true" style={{ left: box.l, right: box.r, ["--cell" as string]: `${cell}px`, ["--mid" as string]: `${mid}px` }}>
          <span className="pw-row" style={{ transform: `translateX(${-scroll}px)` }}>
          {Array.from({ length: len }, (_, i) => {
            // In the ok state each dot travels to the middle of the field (--dx), then the check takes over.
            const dx = `calc(var(--mid) - ${(i + 0.5) * cell - scroll}px)`;
            return peek?.i === i
              ? <span key={i} className="pw-ch">{peek.ch}</span>
              : <span key={i} className="pw-dot" style={{ ["--dx" as string]: dx, transitionDelay: ok ? `${i * 18}ms` : undefined }} />;
          })}
          </span>
        </span>
      )}
      {ok && (
        <span className="pw-check" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M6 12.5l4 4 8-9" /></svg>
        </span>
      )}
      <button type="button" className="pw-eye" aria-label={visible ? hide : show} title={visible ? hide : show}
        aria-pressed={visible} onClick={() => setVisible((v) => !v)}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
          <circle cx="12" cy="12" r="3" />
          {visible && <path d="M4 4l16 16" />}
        </svg>
      </button>
    </span>
  );
}
