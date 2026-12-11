"use server";

// Platform admin actions (/admin). Every one checks requireAdmin() itself: a server action is a
// public endpoint, so the page being admin-only is not enough.
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { db } from "./db";
import { requireAdmin } from "./auth";
import { PLANS, dealUsed, isPlan, nextPaidUntil, omr, priceFor } from "./billing";

const str = (f: FormData, k: string, max = 120) => String(f.get(k) ?? "").trim().slice(0, max);
const shopUrl = (id: string, q: string) => `/admin/shops/${encodeURIComponent(id)}?${q}`;
const log = (adminEmail: string, action: string, merchantId: string | null, detail?: string | null) =>
  db.adminLog.create({ data: { adminEmail, action, merchantId, detail: detail || null } });

/** Record a bank transfer (or any payment taken outside the app) and extend the subscription. */
export async function recordPayment(f: FormData) {
  const admin = await requireAdmin();
  const id = str(f, "id", 40);
  const plan = f.get("plan");
  const reference = str(f, "reference", 80) || null;
  const note = str(f, "note", 200);
  const amountIn = str(f, "amount", 12);
  if (!isPlan(plan)) redirect(shopUrl(id, "e=plan"));

  let amountTyped: number | null = null;
  if (amountIn) {
    const n = Number(amountIn);
    if (!Number.isFinite(n) || n < 0 || n > 1000) redirect(shopUrl(id, "e=amount"));
    amountTyped = Math.round(n * 1000);
  }

  // One transaction that first locks the shop row: two quick submits (a double click) run one after
  // the other, so the second sees the first payment (duplicate check below) and the new end date
  // always builds on the latest one, never on a stale read.
  let outcome: "ok" | "missing" | "dup" | "ref";
  try {
    outcome = await db.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "Merchant" WHERE id = ${id} FOR UPDATE`;
      if (!locked.length) return "missing" as const;
      const m = await tx.merchant.findUniqueOrThrow({ where: { id } });

      // Default: what the shop owes now (first-time prices from billing.ts). An admin may type another
      // amount, e.g. a partial transfer, in OMR with up to 3 decimals.
      const payments = await tx.payment.findMany({ where: { merchantId: m.id, voidedAt: null }, select: { plan: true } });
      const amountBaisa = amountTyped ?? priceFor(plan, dealUsed(plan, m, payments));

      // Without a reference, any manual payment for this shop in the last 2 minutes means a resubmit
      // (a double click, or two admins on the same transfer). Not compared by amount: the second
      // submit can compute a different default price once the first one used the first-time deal.
      // A genuine second payment that soon needs its transfer reference.
      if (!reference) {
        const dup = await tx.payment.findFirst({
          where: { merchantId: m.id, method: "manual", voidedAt: null, createdAt: { gte: new Date(Date.now() - 120_000) } },
          select: { id: true },
        });
        if (dup) return "dup" as const;
      }

      const paidUntil = nextPaidUntil(m, PLANS[plan].months);
      await tx.payment.create({
        data: {
          merchantId: m.id, plan, months: PLANS[plan].months, amountBaisa, method: "manual", reference,
          note: [note, `سجّلها ${admin.email}`].filter(Boolean).join(" · "), paidUntil,
        },
      });
      await tx.merchant.update({ where: { id: m.id }, data: { plan, paidUntil } });
      await tx.adminLog.create({ data: { adminEmail: admin.email, action: "payment", merchantId: m.id,
        detail: `${plan === "yearly" ? "سنوي" : "شهري"} · ${omr(amountBaisa)} ر.ع${reference ? ` · ${reference}` : ""}` } });
      return "ok" as const;
    });
  } catch (e) {
    // The reference is unique, so the same transfer can't be applied twice.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") outcome = "ref";
    else throw e;
  }
  if (outcome === "missing") redirect("/admin");
  if (outcome !== "ok") redirect(shopUrl(id, `e=${outcome}`));
  revalidatePath("/admin");
  redirect(shopUrl(id, "ok=paid"));
}

/** Suspend a shop (stamping and new sign-ups stop) or lift the suspension. Cards are untouched. */
export async function setSuspended(f: FormData) {
  const admin = await requireAdmin();
  const id = str(f, "id", 40);
  const on = f.get("on") === "1";
  const note = str(f, "note", 200) || null;
  const m = await db.merchant.findUnique({ where: { id }, select: { id: true } });
  if (!m) redirect("/admin");
  if (on && f.get("sure") !== "1") redirect(shopUrl(id, "e=sure"));
  // The change and its log entry land together, or not at all.
  await db.$transaction([
    db.merchant.update({
      where: { id },
      data: on ? { suspendedAt: new Date(), suspendNote: note } : { suspendedAt: null, suspendNote: null },
    }),
    log(admin.email, on ? "suspend" : "resume", id, note),
  ]);
  revalidatePath("/admin");
  redirect(shopUrl(id, on ? "ok=suspended" : "ok=resumed"));
}

/** End the subscription now (paid time and any trial left): stamping and new sign-ups stop until the
 *  shop pays again. Unlike suspending, nothing is kept in reserve. Cards and customers stay. */
export async function endSubscription(f: FormData) {
  const admin = await requireAdmin();
  const id = str(f, "id", 40);
  const note = str(f, "note", 200) || null;
  if (f.get("sure") !== "1") redirect(shopUrl(id, "e=sure"));
  const done = await db.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "Merchant" WHERE id = ${id} FOR UPDATE`;
    if (!locked.length) return false;
    const m = await tx.merchant.findUniqueOrThrow({ where: { id } });
    const now = new Date();
    await tx.merchant.update({ where: { id }, data: {
      ...(m.paidUntil && m.paidUntil > now ? { paidUntil: now } : {}),
      ...(m.trialEndsAt > now ? { trialEndsAt: now } : {}),
    } });
    await tx.adminLog.create({ data: { adminEmail: admin.email, action: "end", merchantId: id,
      detail: [m.paidUntil && m.paidUntil > now ? `كان مدفوع لين ${m.paidUntil.toISOString().slice(0, 10)}` : null, note].filter(Boolean).join(" · ") || null } });
    return true;
  });
  if (!done) redirect("/admin");
  revalidatePath("/admin");
  redirect(shopUrl(id, "ok=ended"));
}

/** Cancel a payment recorded by mistake: its months come off the subscription. The row stays, marked,
 *  and counts nowhere (revenue, first-time deals). Its transfer reference is freed for a correct entry. */
export async function voidPayment(f: FormData) {
  const admin = await requireAdmin();
  const id = str(f, "id", 40);
  const paymentId = str(f, "payment", 40);
  const note = str(f, "note", 200) || null;
  if (f.get("sure") !== "1") redirect(shopUrl(id, "e=sure"));
  const outcome = await db.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "Merchant" WHERE id = ${id} FOR UPDATE`;
    if (!locked.length) return "missing" as const;
    const p = await tx.payment.findFirst({ where: { id: paymentId, merchantId: id, voidedAt: null } });
    if (!p) return "gone" as const;
    const m = await tx.merchant.findUniqueOrThrow({ where: { id } });
    await tx.payment.update({ where: { id: p.id }, data: {
      voidedAt: new Date(), reference: null,
      voidNote: [note, p.reference ? `المرجع كان ${p.reference}` : null, `ألغاها ${admin.email}`].filter(Boolean).join(" · "),
    } });
    const last = await tx.payment.findFirst({ where: { merchantId: id, voidedAt: null }, orderBy: { createdAt: "desc" }, select: { plan: true } });
    let paidUntil: Date | null = null;
    if (last && m.paidUntil) {
      paidUntil = new Date(m.paidUntil);
      paidUntil.setMonth(paidUntil.getMonth() - p.months);
    }
    // The plan follows the last valid payment (so a cancelled yearly payment doesn't use up the
    // first-year price). No valid payment left: back to "never subscribed".
    await tx.merchant.update({ where: { id }, data: last ? { paidUntil, plan: last.plan } : { paidUntil: null, plan: null } });
    await tx.adminLog.create({ data: { adminEmail: admin.email, action: "void", merchantId: id,
      detail: [`${p.plan === "yearly" ? "سنوي" : "شهري"} · ${omr(p.amountBaisa)} ر.ع`, p.reference, note].filter(Boolean).join(" · ") } });
    return "ok" as const;
  });
  if (outcome === "missing") redirect("/admin");
  if (outcome === "gone") redirect(shopUrl(id, "e=gone"));
  revalidatePath("/admin");
  redirect(shopUrl(id, "ok=voided"));
}

/** Delete a shop for good: its customers, cards, stamps, staff, payments and logo go with it (cascade).
 *  The admin must type the shop's email. The admin log keeps a line about it. */
export async function deleteShop(f: FormData) {
  const admin = await requireAdmin();
  const id = str(f, "id", 40);
  const typed = str(f, "confirm", 200).toLowerCase();
  const m = await db.merchant.findUnique({ where: { id }, select: { id: true, email: true, shopName: true, _count: { select: { customers: true } } } });
  if (!m) redirect("/admin");
  if (m.email.toLowerCase() === admin.email.toLowerCase()) redirect(shopUrl(id, "e=self"));
  if (typed !== m.email.toLowerCase()) redirect(shopUrl(id, "e=confirm"));
  await db.$transaction([
    db.merchant.delete({ where: { id } }),
    log(admin.email, "delete", id, `${m.shopName} · ${m.email} · ${m._count.customers} زبون`),
  ]);
  revalidatePath("/admin");
  redirect("/admin?ok=deleted");
}

/** Mark a contact request from the site as handled (someone called them back), or reopen it. */
export async function setLeadHandled(f: FormData) {
  const admin = await requireAdmin();
  const id = str(f, "id", 40);
  const on = f.get("on") === "1";
  const r = await db.lead.updateMany({ where: { id }, data: { handledAt: on ? new Date() : null } });
  if (r.count) await log(admin.email, "lead", null, `${on ? "تم التواصل" : "رجع مفتوح"} · ${id}`);
  revalidatePath("/admin/leads");
  const s = str(f, "s", 10);
  redirect(s === "all" || s === "done" ? `/admin/leads?s=${s}` : "/admin/leads");
}
