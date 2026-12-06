"use client";
import { useState } from "react";

/** Copies a link (a customer's card, a staff sign-in) so the shop can send it on WhatsApp. */
export default function CopyLink({ url, label, done: doneLabel, prompt }: { url: string; label: string; done: string; prompt: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="btn ghost"
      style={{ minHeight: 36, padding: "0 12px", fontSize: 14 }}
      onClick={async () => {
        try { await navigator.clipboard.writeText(url); setDone(true); setTimeout(() => setDone(false), 2000); }
        catch { window.prompt(prompt, url); }
      }}
    >
      {done ? doneLabel : label}
    </button>
  );
}
