import type { NextConfig } from "next";
import { networkInterfaces } from "node:os";

const prod = process.env.NODE_ENV === "production";

// Content Security Policy. Next's own inline bootstrap scripts need 'unsafe-inline' unless we
// move to per-request nonces; the rest still blocks other sites' scripts, plugins, framing and
// forms posting elsewhere. Dev mode also needs 'unsafe-eval' for fast refresh.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${prod ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self'${prod ? "" : " ws:"}`,
  "media-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(prod ? ["upgrade-insecure-requests"] : []),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Card, staff and reset links carry secret tokens in the path: never send them to other sites.
  { key: "Referrer-Policy", value: "same-origin" },
  // The scanner needs the camera on our own pages; nothing else gets it.
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ...(prod ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }] : []),
];

// Nearly every page here is per-user and dynamic (dashboard, cards), so we use the
// classic rendering model rather than Cache Components.
// Dev only: let a phone on the same Wi-Fi open the dev server by this computer's network address.
const lanHosts = prod
  ? []
  : Object.values(networkInterfaces()).flat().flatMap((a) => (a && a.family === "IPv4" && !a.internal ? [a.address] : []));

const nextConfig: NextConfig = {
  serverExternalPackages: ["@prisma/client"],
  allowedDevOrigins: lanHosts,
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
