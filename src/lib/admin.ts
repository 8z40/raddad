import "server-only";
import type { Access } from "./billing";

/** Arabic label and pill style for a shop's subscription state, shared by the admin pages. */
export const STATE_LABEL: Record<Access["state"], { text: string; ok: boolean }> = {
  active: { text: "مشترك", ok: true },
  trial: { text: "تجربة", ok: true },
  unpaid: { text: "ما دفع", ok: false },
  expired: { text: "منتهي", ok: false },
  suspended: { text: "موقوف", ok: false },
};

export const dayAr = (d: Date) =>
  new Intl.DateTimeFormat("ar-OM-u-nu-latn", { dateStyle: "medium", timeZone: "Asia/Muscat" }).format(d);

/** Labels for AdminLog.action. */
export const ADMIN_ACTION: Record<string, string> = {
  payment: "سجّل دفعة", suspend: "أوقف المحل", resume: "رفع الإيقاف", lead: "طلب تواصل",
  "admin-on": "أعطى صلاحية المنصة", "admin-off": "شال صلاحية المنصة",
  end: "أنهى الاشتراك", void: "ألغى دفعة", delete: "حذف المحل",
};
