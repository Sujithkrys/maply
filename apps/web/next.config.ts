import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ["three"],
  // hide the dev-only "N" badge so local previews look like the real site
  devIndicators: false,
};

export default nextConfig;
