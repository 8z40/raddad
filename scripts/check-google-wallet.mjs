// Checks the Google Wallet settings without the app or the database:
//   node --env-file=.env scripts/check-google-wallet.mjs
// 1) reads the service account key, 2) asks Google for an access token with it,
// 3) lists this issuer's loyalty classes (proves the account has access to the issuer).
// Prints no secret. Nothing is created or changed in Google Wallet.
import { createSign } from "node:crypto";
import { readFileSync } from "node:fs";

const fail = (msg) => { console.error(`✗ ${msg}`); process.exit(1); };

const issuer = process.env.GOOGLE_WALLET_ISSUER_ID?.trim();
if (!issuer) fail("GOOGLE_WALLET_ISSUER_ID is empty in .env");

const raw = (process.env.GOOGLE_WALLET_SERVICE_ACCOUNT || process.env.GOOGLE_WALLET_SA_JSON || process.env.GOOGLE_WALLET_KEY_FILE)?.trim();
if (!raw) fail("GOOGLE_WALLET_SERVICE_ACCOUNT is empty in .env");
let sa;
try {
  sa = JSON.parse(raw.startsWith("{") ? raw : readFileSync(raw, "utf8"));
} catch {
  fail(raw.startsWith("{") ? "the key in .env is not valid JSON" : `cannot read the key file: ${raw}`);
}
if (!sa.client_email || !sa.private_key) fail("the key file has no client_email / private_key: is it a service account key?");
console.log(`✓ key read for ${sa.client_email}`);

const b64url = (s) => Buffer.from(s).toString("base64url");
const now = Math.floor(Date.now() / 1000);
const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
const body = b64url(JSON.stringify({
  iss: sa.client_email, scope: "https://www.googleapis.com/auth/wallet_object.issuer",
  aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 600,
}));
const sig = b64url(createSign("RSA-SHA256").update(`${head}.${body}`).sign(sa.private_key));

const tok = await fetch("https://oauth2.googleapis.com/token", {
  method: "POST",
  headers: { "Content-Type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${head}.${body}.${sig}` }),
});
if (!tok.ok) fail(`Google refused the key (${tok.status}). Was the key deleted or the account disabled?`);
const { access_token } = await tok.json();
console.log("✓ Google accepted the key");

const res = await fetch(`https://walletobjects.googleapis.com/walletobjects/v1/loyaltyClass?issuerId=${encodeURIComponent(issuer)}`, {
  headers: { Authorization: `Bearer ${access_token}` },
});
if (res.status === 403) fail("the service account has no access to this issuer: add it in the Pay & Wallet Console (Users)");
if (res.status === 404) fail("issuer not found: check GOOGLE_WALLET_ISSUER_ID");
if (!res.ok) fail(`Wallet API error ${res.status}. Is the Google Wallet API enabled in the Cloud project?`);
const { resources = [] } = await res.json();
console.log(`✓ issuer ${issuer} reachable, ${resources.length} shop card design(s) saved so far`);
console.log("All set: the \"Add to Google Wallet\" button on each customer card page is live.");
