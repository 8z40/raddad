"use client";

import Link from "next/link";
import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { loginStep } from "@/lib/actions";
import PasswordInput from "./PasswordInput";

type L = { bad: string; slow: string; forgot: string; submit: string; busy: string; welcome: string };

/** Login: a wrong password shakes the field; the right one turns the dots into a check, then opens the dashboard. */
export default function LoginForm({ l, email, password, showPw, hidePw, initialError }:
  { l: L; email: string; password: string; showPw: string; hidePw: string; initialError?: "bad" | "slow" }) {
  const [res, action, pending] = useActionState(loginStep, null);
  const router = useRouter();
  const r = res?.r ?? initialError ?? null;

  useEffect(() => {
    if (res?.r !== "ok") return;
    router.prefetch("/dashboard");
    const t = setTimeout(() => router.replace("/dashboard"), 1100);
    return () => clearTimeout(t);
  }, [res, router]);

  return (
    <form action={action} className="form" style={{ display: "grid", gap: 18 }}>
      {r && r !== "ok" && <p key={res?.n ?? 0} className="alert bad" role="alert">{r === "slow" ? l.slow : l.bad}</p>}
      <label>{email}<input key={res?.n ?? 0} name="email" type="email" required autoComplete="email" dir="ltr" defaultValue={res?.email} readOnly={r === "ok"} /></label>
      <label>{password}<PasswordInput name="password" required autoComplete="current-password" show={showPw} hide={hidePw}
        state={r === "ok" ? "ok" : r === "bad" && res ? "wrong" : null} pulse={res?.n} readOnly={r === "ok"} /></label>
      <p className="small" style={{ marginTop: -6 }}><Link href="/forgot">{l.forgot}</Link></p>
      <button className={`btn block${r === "ok" ? " ok" : ""}`} type="submit" disabled={pending || r === "ok"} aria-live="polite">
        {r === "ok" ? l.welcome : pending ? l.busy : l.submit}
      </button>
    </form>
  );
}
