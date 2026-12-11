// Activate or renew a shop's subscription by hand (bank transfer during the pilot, before the payment gateway).
//
//   node scripts/activate.mjs <shop email> <monthly|yearly> [transfer reference] [note]
//
// Adds the plan's months on top of whatever is left and records a Payment row. First-time prices
// follow src/lib/billing.ts (PLANS, dealUsed): the 1-rial month only for a shop never subscribed
// (no payment and never activated by hand), the 59-rial year once per shop, even after monthly.
// Refuses a reference that was already used, locks the shop row so two runs can't both apply,
// and writes an AdminLog entry. Prices and rules mirror billing.ts; change both together.
import { PrismaClient } from "@prisma/client";
import { userInfo } from "node:os";

const PLANS = { monthly: { months: 1, amountBaisa: 7000, firstBaisa: 1000 }, yearly: { months: 12, amountBaisa: 70000, firstBaisa: 59000 } };
const dealUsed = (planKey, m, payments) =>
  planKey === "monthly" ? payments.length > 0 || m.paidUntil !== null : m.plan === "yearly" || payments.some((p) => p.plan === "yearly");

const [email, planKey, reference, note] = process.argv.slice(2);
if (!email || !PLANS[planKey]) {
  console.error("Usage: node scripts/activate.mjs <shop email> <monthly|yearly> [reference] [note]");
  process.exit(1);
}

const db = new PrismaClient();
try {
  const found = await db.merchant.findUnique({ where: { email: email.toLowerCase() }, select: { id: true } });
  if (!found) throw new Error(`No shop with email ${email}`);
  if (reference && (await db.payment.findUnique({ where: { reference } }))) throw new Error(`Reference ${reference} was already used`);

  const plan = PLANS[planKey];
  const done = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Merchant" WHERE id = ${found.id} FOR UPDATE`;
    const m = await tx.merchant.findUniqueOrThrow({ where: { id: found.id } });
    const payments = await tx.payment.findMany({ where: { merchantId: m.id, voidedAt: null }, select: { plan: true } });
    const amountBaisa = dealUsed(planKey, m, payments) ? plan.amountBaisa : plan.firstBaisa;
    const now = new Date();
    const base = [now, m.trialEndsAt, m.paidUntil ?? now].reduce((a, b) => (b > a ? b : a));
    const paidUntil = new Date(base);
    paidUntil.setMonth(paidUntil.getMonth() + plan.months);
    await tx.payment.create({ data: { merchantId: m.id, plan: planKey, months: plan.months, amountBaisa,
      method: "manual", reference: reference || null, note: note || null, paidUntil } });
    await tx.merchant.update({ where: { id: m.id }, data: { plan: planKey, paidUntil } });
    await tx.adminLog.create({ data: { adminEmail: `script:${userInfo().username}`, action: "payment", merchantId: m.id,
      detail: `${planKey === "yearly" ? "سنوي" : "شهري"} · ${amountBaisa / 1000} ر.ع${reference ? ` · ${reference}` : ""} · activate.mjs` } });
    return { shopName: m.shopName, amountBaisa, paidUntil };
  });
  console.log(`${done.shopName}: ${planKey} (${done.amountBaisa / 1000} OMR) active until ${done.paidUntil.toISOString().slice(0, 10)}`);
} catch (e) {
  console.error(String(e.message ?? e));
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
