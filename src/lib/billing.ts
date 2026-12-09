// Plans and subscription state. No "server-only": the billing page and scripts share it.
//
// There is no free trial. A new shop can set up its card and print its poster right away, but
// stamping and new customer sign-ups start once the first month is paid. The first month of the
// monthly plan is discounted for shops never subscribed, and a shop's first yearly subscription is
// discounted too (even if it was on the monthly plan before); renewals pay the regular price.
// Amounts are in baisa (1 OMR = 1000 baisa). Prices mirror the marketing site; change both together.
//
// The payment gateway (not chosen yet) will plug in like this:
//   1. startCheckout asks priceFor() for the amount, creates a checkout session at the gateway
//      (server-side secret key), stores its id, and redirects the owner to the gateway's payment page.
//   2. The gateway sends the owner back to /dashboard/billing?paid=<session>; the server asks the
//      gateway for the session status (never trusting the redirect alone) and, if paid, records a
//      Payment with the session id as the reference (unique, so it is applied once) and the new
//      paidUntil from nextPaidUntil().
// Until then, scripts/activate.mjs records bank-transfer payments by hand.

export const WARN_DAYS = 7; // show the "subscription ends soon" bar from this many days before

export const PLANS = {
  monthly: { months: 1, amountBaisa: 7_000, firstBaisa: 1_000 },
  yearly: { months: 12, amountBaisa: 70_000, firstBaisa: 59_000 }, // two months free; first year 59
} as const;
export type PlanKey = keyof typeof PLANS;
export const isPlan = (v: unknown): v is PlanKey => v === "monthly" || v === "yearly";

/** The 1-rial first month is only for shops that were never subscribed. A shop that has paid, or that
 *  the team activated by hand (paidUntil set without a payment row), pays the regular price, also
 *  when it comes back after its subscription ended. */
export const subscribedBefore = (m: { paidUntil: Date | null }, paymentCount: number) => paymentCount > 0 || m.paidUntil !== null;

/** Has this shop already had the first-time price of this plan?
 *  monthly: any subscription before (see subscribedBefore).
 *  yearly: any yearly payment before, or the team set it on the yearly plan by hand. A shop that only
 *  paid monthly still gets its first year at the discount. */
export const dealUsed = (plan: PlanKey, m: { paidUntil: Date | null; plan: string | null }, payments: { plan: string }[]) =>
  plan === "monthly" ? subscribedBefore(m, payments.length) : m.plan === "yearly" || payments.some((p) => p.plan === "yearly");

/** What the shop pays for this plan now: pass dealUsed() for the same plan. */
export const priceFor = (plan: PlanKey, used: boolean) => (used ? PLANS[plan].amountBaisa : PLANS[plan].firstBaisa);

export const omr = (baisa: number) => (baisa / 1000).toFixed(baisa % 1000 ? 3 : 0);

export type Access =
  | { state: "unpaid" }
  | { state: "trial"; until: Date; daysLeft: number }
  | { state: "active"; until: Date; daysLeft: number; plan: string | null }
  | { state: "expired"; since: Date }
  | { state: "suspended"; since: Date };

const daysUntil = (d: Date, now: Date) => Math.max(0, Math.ceil((d.getTime() - now.getTime()) / 864e5));

/** Where the shop stands. "trial" only remains for shops that signed up while the free trial existed. */
export function accessOf(m: { trialEndsAt: Date; paidUntil: Date | null; plan: string | null; suspendedAt?: Date | null }, now = new Date()): Access {
  if (m.suspendedAt) return { state: "suspended", since: m.suspendedAt }; // a platform admin's stop wins over a paid month
  if (m.paidUntil && m.paidUntil > now) return { state: "active", until: m.paidUntil, daysLeft: daysUntil(m.paidUntil, now), plan: m.plan };
  if (m.trialEndsAt > now) return { state: "trial", until: m.trialEndsAt, daysLeft: daysUntil(m.trialEndsAt, now) };
  if (!m.paidUntil) return { state: "unpaid" };
  return { state: "expired", since: m.paidUntil };
}

/** Can the shop stamp and take new customers right now? */
export const isOpen = (a: Access) => a.state === "active" || a.state === "trial";

/** New end date when paying `months` now: added to what is left (paid or trial), never lost. */
export function nextPaidUntil(m: { trialEndsAt: Date; paidUntil: Date | null }, months: number, now = new Date()) {
  const base = [now, m.trialEndsAt, m.paidUntil ?? now].reduce((a, b) => (b > a ? b : a));
  const d = new Date(base);
  d.setMonth(d.getMonth() + months);
  return d;
}
