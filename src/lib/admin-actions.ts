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

  const m = await db.merchant.findUnique({ where: { id } });
  if (!m) redirect("/admin");

  // Default: what the shop owes now (first-month price until it has paid once). An admin may type
  // another amount, e.g. a partial transfer, in OMR with up to 3 decimals.
  let amountBaisa: number = priceFor(plan, dealUsed(plan, m, await db.payment.findMany({ where: { merchantId: m.id }, select: { plan: true } })));
  if (amountIn) {
    const n = Number(amountIn);
    if (!Number.isFinite(n) || n < 0 || n > 1000) redirect(shopUrl(id, "e=amount"));
    amountBaisa = Math.round(n * 1000);
  }

  // A double click (or a resubmitted form) without a reference would record the same transfer twice:
  // refuse an identical payment for this shop made in the last 2 minutes.
  if (!reference) {
    const dup = await db.payment.findFirst({
      where: { merchantId: m.id, plan, amountBaisa, method: "manual", createdAt: { gte: new Date(Date.now() - 120_000) } },
      select: { id: true },
    });
    if (dup) redirect(shopUrl(id, "e=dup"));
  }

  const paidUntil = nextPaidUntil(m, PLANS[plan].months);
  try {
    await db.$transaction([
      db.payment.create({
        data: {
          merchantId: m.id, plan, months: PLANS[plan].months, amountBaisa, method: "manual", reference,
          note: [note, `سجّلها ${admin.email}`].filter(Boolean).join(" · "), paidUntil,
        },
      }),
      db.merchant.update({ where: { id: m.id }, data: { plan, paidUntil } }),
      log(admin.email, "payment", m.id, `${plan === "yearly" ? "سنوي" : "شهري"} · ${omr(amountBaisa)} ر.ع${reference ? ` · ${reference}` : ""}`),
    ]);
  } catch (e) {
    // The reference is unique, so the same transfer can't be applied twice.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") redirect(shopUrl(id, "e=ref"));
    throw e;
  }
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
  await db.merchant.update({
    where: { id },
    data: on ? { suspendedAt: new Date(), suspendNote: note } : { suspendedAt: null, suspendNote: null },
  });
  await log(admin.email, on ? "suspend" : "resume", id, note);
  revalidatePath("/admin");
  redirect(shopUrl(id, on ? "ok=suspended" : "ok=resumed"));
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
