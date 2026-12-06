"use client";
import { useEffect, useRef } from "react";

/** A number that counts up from 0 when it first appears. The server renders the final value,
 *  so it reads correctly without JavaScript and for people who ask for reduced motion. */
export default function CountUp({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || value <= 0 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const node = el.firstChild;
    if (!node) return;
    const ms = Math.min(1200, 500 + value * 20);
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / ms);
      node.nodeValue = String(Math.round(value * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); node.nodeValue = String(value); };
  }, [value]);
  return <span ref={ref}>{value}</span>;
}
