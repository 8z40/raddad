"use client";
export default function PrintButton({ label }: { label: string }) {
  return <button className="btn dark" type="button" onClick={() => window.print()}>{label}</button>;
}
