// Raddad site motion: scroll reveal, header depth, scroll progress, button ripple.
// Loaded at the end of <body>, after the plans and FAQ are rendered.
(() => {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // scroll progress + header shadow (one passive listener, painted once per frame)
  const bar = document.createElement("div");
  bar.className = "progress";
  document.body.prepend(bar);
  const header = document.querySelector("header");
  let ticking = false;
  const paint = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
    header && header.classList.toggle("scrolled", scrollY > 8);
    ticking = false;
  };
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(paint); } }, { passive: true });
  paint();

  if (still) return;

  // scroll reveal, staggered within each group
  const groups = [".sec-h", ".steps > .step", "#tools .split > div > h2, #tools .split > div > .lead", ".list li", ".types > .type",
    ".plans > .plan", "#faq details", ".contact .split > *"];
  // The footer is not in the list: it sits in the last strip of the page, which the observer's
  // bottom margin never lets in, so its text stayed hidden.
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const el = e.target;
      el.classList.add("in");
      io.unobserve(el);
      // once revealed, drop the reveal classes so hover effects use their own quick timing
      setTimeout(() => { el.classList.remove("rv", "in"); el.style.removeProperty("--i"); }, 900 + Number(el.style.getPropertyValue("--i") || 0) * 90);
    }
  }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
  for (const sel of groups) {
    document.querySelectorAll(sel).forEach((el, i) => {
      el.classList.add("rv");
      el.style.setProperty("--i", String(i % 8));
      io.observe(el);
    });
  }
  // Safety net: at the bottom of the page, show anything still waiting to reveal.
  addEventListener("scroll", function atEnd() {
    if (innerHeight + scrollY < document.documentElement.scrollHeight - 4) return;
    document.querySelectorAll(".rv:not(.in)").forEach((el) => { el.classList.add("in"); io.unobserve(el); });
    removeEventListener("scroll", atEnd);
  }, { passive: true });

  // phone tilts toward the pointer, eased each frame; only on devices with a real mouse
  const phone = document.querySelector(".hero .phone");
  const hero = document.querySelector(".hero");
  if (phone && hero && matchMedia("(hover: hover) and (pointer: fine)").matches) {
    let tx = 0, ty = 0, x = 0, y = 0, raf = 0;
    const loop = () => {
      x += (tx - x) * 0.12; y += (ty - y) * 0.12;
      phone.style.setProperty("--ry", `${(x * 14).toFixed(2)}deg`);
      phone.style.setProperty("--rx", `${(-y * 10).toFixed(2)}deg`);
      phone.style.setProperty("--gx", `${50 + x * 40}%`);
      phone.style.setProperty("--gy", `${30 + y * 40}%`);
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.001 ? requestAnimationFrame(loop) : 0;
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
    hero.addEventListener("pointermove", (ev) => {
      const r = phone.getBoundingClientRect();
      tx = Math.max(-1, Math.min(1, (ev.clientX - (r.left + r.width / 2)) / (r.width * 1.2)));
      ty = Math.max(-1, Math.min(1, (ev.clientY - (r.top + r.height / 2)) / (r.height * 0.9)));
      phone.style.setProperty("--glare", "1");
      kick();
    });
    hero.addEventListener("pointerleave", () => { tx = 0; ty = 0; phone.style.setProperty("--glare", "0"); kick(); });
  }

  // ---- microinteractions (2026-12-09) ----
  // 02 tab indicator: one highlight slides between the shop-type chips; CSS transitions retarget if clicked again mid-way
  const chips = document.getElementById("chips");
  if (chips) {
    const ind = document.createElement("span");
    ind.className = "slide-ind"; ind.setAttribute("aria-hidden", "true");
    chips.prepend(ind); chips.classList.add("slide");
    let placed = false;
    const place = () => {
      const on = chips.querySelector('.chip[aria-pressed="true"]');
      if (!on) return;
      if (!placed) ind.style.transition = "none";
      ind.style.transform = `translate(${on.offsetLeft}px, ${on.offsetTop}px)`;
      ind.style.width = `${on.offsetWidth}px`; ind.style.height = `${on.offsetHeight}px`;
      if (!placed) { void ind.offsetWidth; ind.style.transition = ""; placed = true; }
    };
    new MutationObserver(place).observe(chips, { subtree: true, attributes: true, attributeFilter: ["aria-pressed"] });
    addEventListener("resize", place);
    document.fonts?.ready.then(place);
    place();
  }

  // 03 number counter: the demo card's visit count rolls each time it changes
  const cnt = document.getElementById("cnt");
  if (cnt) new MutationObserver(() => { cnt.classList.remove("tick"); void cnt.offsetWidth; cnt.classList.add("tick"); })
    .observe(cnt, { childList: true, characterData: true, subtree: true });

  const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (finePointer) {
    // 05 magnetic button: the main call to action leans up to 10px toward the mouse
    const mag = document.querySelector(".hero .ctas .b-rose");
    if (mag) {
      const zone = mag.parentElement;
      zone.addEventListener("pointermove", (ev) => {
        const r = mag.getBoundingClientRect();
        const dx = ev.clientX - (r.left + r.width / 2), dy = ev.clientY - (r.top + r.height / 2);
        const d = Math.hypot(dx, dy), reach = Math.max(r.width, r.height);
        const k = d > reach ? 0 : (1 - d / reach) * 10 / Math.max(d, 1);
        mag.style.translate = `${(dx * k).toFixed(1)}px ${(dy * k).toFixed(1)}px`;
      });
      zone.addEventListener("pointerleave", () => { mag.style.translate = "0 0"; });
    }
    // 06 spotlight: the light sits exactly under the mouse on cards
    document.addEventListener("pointermove", (ev) => {
      const card = ev.target.closest?.(".type, .plan, .step");
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${ev.clientX - r.left}px`);
      card.style.setProperty("--my", `${ev.clientY - r.top}px`);
    }, { passive: true });
  }

  // ripple from the click point
  document.addEventListener("pointerdown", (ev) => {
    const btn = ev.target.closest(".btn");
    if (!btn || btn.getAttribute("aria-disabled") === "true") return;
    const r = btn.getBoundingClientRect();
    const size = Math.hypot(r.width, r.height) * 2;
    const s = document.createElement("span");
    s.className = "rip";
    s.style.cssText = `width:${size}px;height:${size}px;left:${ev.clientX - r.left - size / 2}px;top:${ev.clientY - r.top - size / 2}px`;
    btn.append(s);
    s.addEventListener("animationend", () => s.remove());
  });
})();
