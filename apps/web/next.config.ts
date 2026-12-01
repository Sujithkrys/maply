import type { NextConfig } from "next";

/**
 * Security headers for every route.
 * CSP: Next's inline bootstrap scripts need 'unsafe-inline' (no nonces); three.js meshopt
 * decoding compiles WebAssembly ('wasm-unsafe-eval') in blob: workers; HDRIs/textures load
 * from data:/blob: URLs; map tiles come from OSM / Esri; Supabase (REST, Auth, Storage, and
 * the public brand-logo URLs) is the only other origin. Dev adds 'unsafe-eval' for React
 * Refresh. frame-ancestors 'none' + X-Frame-Options: DENY stop clickjacking of signed-in pages.
 * Captcha (Cloudflare Turnstile) is allowed only when its site key is configured.
 */
const SUPABASE = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim().replace(/\/+$/, "");
const SUPA = /^https:\/\/[^\s/]+$/.test(SUPABASE) ? SUPABASE : "";
const SUPA_WS = SUPA ? SUPA.replace(/^https:/, "wss:") : "";
const TURNSTILE = (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "").trim() ? "https://challenges.cloudflare.com" : "";
const TILES = "https://tile.openstreetmap.org https://server.arcgisonline.com";
const DEV = process.env.NODE_ENV !== "production";

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${DEV ? " 'unsafe-eval'" : ""} ${TURNSTILE}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' blob: data: ${SUPA} ${TILES}`,
  "font-src 'self' data:",
  `connect-src 'self' blob: data: ${SUPA} ${SUPA_WS} ${TILES} ${TURNSTILE}`,
  "worker-src 'self' blob:",
  "media-src 'self' blob: data:",
  `frame-src ${TURNSTILE || "'none'"}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].map((d) => d.replace(/\s+/g, " ").trim()).join("; ");

const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), payment=(), usb=()" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ["three"],
  // hide the dev-only "N" badge so local previews look like the real site
  devIndicators: false,
  async headers() {
    return [
      { source: "/:path*", headers: SECURITY_HEADERS },
      // client share links carry their token in the URL: never send it on as a Referer
      { source: "/s/:path*", headers: [{ key: "Referrer-Policy", value: "no-referrer" }] },
      {
        // detailed library models: always requested with their content version (?v=, lib/scene/models/meshy-meta.ts,
        // written by scripts/optimize-meshy.mjs), so repeat tours load them from cache without a round trip
        source: "/models/meshy/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
};

export default nextConfig;
