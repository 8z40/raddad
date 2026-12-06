// Demo data for local testing: node prisma/seed.mjs
// Demo login: demo@raddad.test / demo-pass-2026
import { PrismaClient } from "@prisma/client";
import { randomBytes, scryptSync } from "node:crypto";

const db = new PrismaClient();
const salt = randomBytes(16);
const passwordHash = `${salt.toString("hex")}:${scryptSync("demo-pass-2026", salt, 64).toString("hex")}`;

await db.merchant.deleteMany({ where: { email: "demo@raddad.test" } });
const m = await db.merchant.create({
  data: {
    ownerName: "سالم", shopName: "صالون الوادي", email: "demo@raddad.test", phone: "+96891234567",
    passwordHash, slug: "salon-alwadi-demo", paidUntil: new Date(Date.now() + 30 * 864e5), plan: "monthly", city: "السيب", businessType: "صالون / حلاق",
    program: { create: { reward: "حلاقة مجانية", stampIcon: "scissors", visitsRequired: 8, cooldownMinutes: 240 } },
  },
});

const people = [["أحمد البلوشي", "92000001", 3], ["خالد الحارثي", "92000002", 8], ["سعيد المعمري", "92000003", 5], ["يوسف الكندي", "92000004", 1]];
for (const [name, ph, stamps] of people) {
  const days = Math.floor(Math.random() * 10) + 1;
  const card = await db.card.create({
    data: {
      token: randomBytes(12).toString("base64url"), merchant: { connect: { id: m.id } }, stamps, totalVisits: stamps,
      lastStampAt: new Date(Date.now() - days * 864e5),
      customer: { create: { merchantId: m.id, name, phone: `+968${ph}`, consentAt: new Date() } },
    },
  });
  for (let i = 0; i < stamps; i++)
    await db.stamp.create({ data: { cardId: card.id, merchantId: m.id, kind: "stamp", createdAt: new Date(Date.now() - (days + i * 7) * 864e5) } });
}
console.log("Seeded demo shop: /j/salon-alwadi-demo");
await db.$disconnect();
