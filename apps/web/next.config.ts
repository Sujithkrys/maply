import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ["three"],
  // hide the dev-only "N" badge so local previews look like the real site
  devIndicators: false,
  async headers() {
    return [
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
