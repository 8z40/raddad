"use client";

import { useEffect } from "react";

/**
 * Small motions that run on every app page (mounted once in the root layout):
 *  - sliding highlight in tab-like groups (.seg, the sidebar nav): the highlight moves to the new choice
 *  - table rows glide to their new place when the order changes (tables with data-flip)
 * Everything uses CSS transitions, so a change of mind halfway simply retargets the motion.
 * Nothing runs for people who ask for reduced motion; the pages work the same without it.
 */
const TABS = ".seg, .side nav";
const ACTIVE = ':scope > label:has(input:checked), :scope > a[aria-current="true"], :scope > a[aria-current="page"]';

function placeIndicator(group: HTMLElement, target?: Element | null) {
  let ind = group.querySelector<HTMLElement>(":scope > .slide-ind");
  if (!ind) {
    ind = document.createElement("span");
    ind.className = "slide-ind";
    ind.setAttribute("aria-hidden", "true");
    group.prepend(ind);
    group.classList.add("slide");
  }
  const el = (target ?? group.querySelector(ACTIVE)) as HTMLElement | null;
  // The scan link has its own gold button look: no highlight behind it.
  if (!el || el.classList.contains("scanlink")) { ind.style.opacity = "0"; return; }
  const first = ind.dataset.placed !== "1";
  if (first) ind.style.transition = "none";
  ind.style.opacity = "1";
  ind.style.transform = `translate(${el.offsetLeft}px, ${el.offsetTop}px)`;
  ind.style.width = `${el.offsetWidth}px`;
  ind.style.height = `${el.offsetHeight}px`;
  if (first) { void ind.offsetWidth; ind.style.transition = ""; ind.dataset.placed = "1"; }
}

export default function Motion() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const refresh = () => document.querySelectorAll<HTMLElement>(TABS).forEach((g) => placeIndicator(g));

    // Move the highlight the moment someone picks, before the page answers.
    const onClick = (e: Event) => {
      const item = (e.target as Element).closest?.(".seg > a, .seg > label, .side nav > a");
      if (!item) return;
      const group = item.parentElement as HTMLElement;
      placeIndicator(group, item);
      // Table rows: remember where each row is, so they can glide after the new order arrives.
      snapshotRows();
    };

    // FLIP for rows: First positions saved on click, Last read after React reorders, then Invert and Play.
    let before = new Map<string, number>();
    const snapshotRows = () => {
      before = new Map();
      document.querySelectorAll<HTMLElement>("[data-flip] tr[data-k]").forEach((r) => before.set(r.dataset.k!, r.getBoundingClientRect().top));
    };
    const playRows = () => {
      if (!before.size) return;
      document.querySelectorAll<HTMLElement>("[data-flip] tr[data-k]").forEach((r) => {
        const was = before.get(r.dataset.k!);
        if (was === undefined) return;
        const dy = was - r.getBoundingClientRect().top;
        if (!dy) return;
        r.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 450, easing: "cubic-bezier(.2,.8,.2,1)" });
      });
      before = new Map();
    };

    // Settle tables after their entrance, so moved rows don't replay it.
    const settle = () => setTimeout(() => document.querySelectorAll("[data-flip]").forEach((t) => t.setAttribute("data-settled", "")), 700);

    let raf = 0;
    const mo = new MutationObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => { refresh(); playRows(); settle(); });
    });
    mo.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-current", "checked"] });
    const onChange = (e: Event) => { if ((e.target as Element).closest?.(".seg")) refresh(); };
    // A row that is about to leave its list (e.g. a lead marked done) slides out at once, before the server answers.
    const onSubmit = (e: Event) => { (e.target as Element).closest?.("[data-leave] tr")?.classList.add("leaving"); };

    refresh();
    settle();
    document.addEventListener("click", onClick, true);
    document.addEventListener("change", onChange);
    document.addEventListener("submit", onSubmit);
    addEventListener("resize", refresh);
    document.fonts?.ready.then(refresh);
    return () => {
      mo.disconnect();
      cancelAnimationFrame(raf);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("change", onChange);
      document.removeEventListener("submit", onSubmit);
      removeEventListener("resize", refresh);
    };
  }, []);
  return null;
}
