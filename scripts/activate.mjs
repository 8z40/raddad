// Activate or renew a shop's subscription by hand (bank transfer during the pilot, before the payment gateway).
//
//   node scripts/activate.mjs <shop email> <monthly|yearly> [transfer reference] [note]
//
// Adds the plan's months on top of whatever is left, records a Payment row (the first payment of a
// monthly plan is the discounted first-month price),
// and refuses a reference that was already used, so the same transfer can't be applied twice.
// Prices and the date rule mirror src/lib/billing.ts; change both together.
import { PrismaClient } from "@prisma/client";

const PLANS = { monthly: { months: 1, amountBaisa: 7000, firstBaisa: 1000 }, yearly: { months: 12, amountBaisa: 70000, firstBaisa: 70000 } };
const [email, planKey, reference, note] = process.argv.slice(2);
if (!email || !PLANS[planKey]) {
  console.error("Usage: node scripts/activate.mjs <shop email> <monthly|yearly> [reference] [note]");
  process.exit(1);
}

const db = new PrismaClient();
try {
  const m = await db.merchant.findUnique({ where: { email: email.toLowerCase() } });
  if (!m) throw new Error(`No shop with email ${email}`);
  if (reference && (await db.payment.findUnique({ where: { reference } }))) throw new Error(`Reference ${reference} was already used`);

  const plan = PLANS[planKey];
  const hasPaid = (await db.payment.count({ where: { merchantId: m.id } })) > 0;
  const amountBaisa = hasPaid ? plan.amountBaisa : plan.firstBaisa;
  const now = new Date();
  const base = [now, m.trialEndsAt, m.paidUntil ?? now].reduce((a, b) => (b > a ? b : a));
  const paidUntil = new Date(base);
  paidUntil.setMonth(paidUntil.getMonth() + plan.months);

  await db.$transaction([
    db.payment.create({ data: { merchantId: m.id, plan: planKey, months: plan.months, amountBaisa,
      method: "manual", reference: reference || null, note: note || null, paidUntil } }),
    db.merchant.update({ where: { id: m.id }, data: { plan: planKey, paidUntil } }),
  ]);
  console.log(`${m.shopName}: ${planKey} (${amountBaisa / 1000} OMR) active until ${paidUntil.toISOString().slice(0, 10)}`);
} catch (e) {
  console.error(String(e.message ?? e));
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
