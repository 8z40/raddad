// Gives or takes away platform admin access (/admin) for an existing owner account.
//   node --env-file=.env scripts/set-admin.mjs owner@example.com        -> admin
//   node --env-file=.env scripts/set-admin.mjs owner@example.com off    -> not admin
//   node --env-file=.env scripts/set-admin.mjs --list                   -> who is admin
// Run it on the server only. There is deliberately no way to do this from the website.
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const [arg, mode] = process.argv.slice(2);
try {
  if (!arg) {
    console.error("usage: set-admin.mjs <email> [off] | --list");
    process.exitCode = 1;
  } else if (arg === "--list") {
    const admins = await db.merchant.findMany({ where: { isPlatformAdmin: true }, select: { email: true, shopName: true } });
    console.log(admins.length ? admins.map((a) => `${a.email}  (${a.shopName})`).join("\n") : "no admins");
  } else {
    const on = mode !== "off";
    const m = await db.merchant.updateMany({ where: { email: arg.trim().toLowerCase() }, data: { isPlatformAdmin: on } });
    if (!m.count) {
      console.error(`no account with the email ${arg}: sign up first, then run this again`);
      process.exitCode = 1;
    } else console.log(`${arg}: ${on ? "is now a platform admin" : "is no longer a platform admin"}`);
  }
} finally {
  await db.$disconnect();
}
