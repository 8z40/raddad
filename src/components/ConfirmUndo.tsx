"use client";

// Undo a stamp from the home page: asks once first, because the home list can reach stamps of any
// age (the scanner's own undo is limited to 15 minutes by the same person).
import { useState } from "react";
import { voidStamp } from "@/lib/actions";
import PendingButton from "./PendingButton";

export default function ConfirmUndo({ id, label, sure, yes, no }: { id: string; label: string; sure: string; yes: string; no: string }) {
  const [asking, setAsking] = useState(false);
  const small = { minHeight: 40, padding: "0 14px", fontSize: 15.5 };
  if (!asking)
    return <button className="btn ghost" style={small} type="button" aria-label={sure} onClick={() => setAsking(true)}>{label}</button>;
  return (
    <form action={voidStamp} style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
      <input type="hidden" name="id" value={id} />
      <span className="small" role="status">{sure}</span>
      <PendingButton className="btn dark" style={small}>{yes}</PendingButton>
      <button className="btn ghost" style={small} type="button" onClick={() => setAsking(false)} autoFocus>{no}</button>
    </form>
  );
}
