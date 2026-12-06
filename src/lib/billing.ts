// Plans, trial and subscription state. No "server-only": the billing page and scripts share it.
//
// Prices are the pilot prices from the marketing site ("ردّاد ولاء", 7 OMR a month) and can change here.
// Amounts are in baisa (1 OMR = 1000 baisa), the unit Thawani uses.
//
// Thawani (not connected yet) will plug in like this:
//   1. startCheckout creates a Thawani checkout session for the plan (server-side secret key),
//      stores its session id, and redirects the owner to Thawani's hosted payment page.
//   2. Thawani sends the owner back to /dashboard/billing?paid=<session>; the server asks Thawani
//      for the session status (never trusting the redirect alone) and, if paid, calls extendSubscription
//      with method "thawani" and the session id as the reference (unique, so it is applied once).

export const TRIAL_DAYS = 30;
export const WARN_DAYS = 7; // show the "trial ends soon" bar from this many days before

export const PLANS = {
  monthly: { months: 1, amountBaisa: 7_000 },
  yearly: { months: 12, amountBaisa: 70_000 }, // two months free
} as const;
export type PlanKey = keyof typeof PLANS;
export const isPlan = (v: unknown): v is PlanKey => v === "monthly" || v === "yearly";

export const omr = (baisa: number) => (baisa / 1000).toFixed(baisa % 1000 ? 3 : 0);

export const trialEnd = (from = new Date()) => new Date(from.getTime() + TRIAL_DAYS * 864e5);

export type Access =
  | { state: "trial"; until: Date; daysLeft: number }
  | { state: "active"; until: Date; daysLeft: number; plan: string | null }
  | { state: "expired"; since: Date };

const daysUntil = (d: Date, now: Date) => Math.max(0, Math.ceil((d.getTime() - now.getTime()) / 864e5));

/** Can the shop stamp and take new customers right now? A paid period wins over the trial. */
export function accessOf(m: { trialEndsAt: Date; paidUntil: Date | null; plan: string | null }, now = new Date()): Access {
  if (m.paidUntil && m.paidUntil > now) return { state: "active", until: m.paidUntil, daysLeft: daysUntil(m.paidUntil, now), plan: m.plan };
  if (m.trialEndsAt > now) return { state: "trial", until: m.trialEndsAt, daysLeft: daysUntil(m.trialEndsAt, now) };
  const since = m.paidUntil && m.paidUntil > m.trialEndsAt ? m.paidUntil : m.trialEndsAt;
  return { state: "expired", since };
}

/** New end date when paying `months` now: added to what is left (paid or trial), never lost. */
export function nextPaidUntil(m: { trialEndsAt: Date; paidUntil: Date | null }, months: number, now = new Date()) {
  const base = [now, m.trialEndsAt, m.paidUntil ?? now].reduce((a, b) => (b > a ? b : a));
  const d = new Date(base);
  d.setMonth(d.getMonth() + months);
  return d;
}
