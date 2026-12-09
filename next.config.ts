import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // `npm run dev` opened from phones over Tailscale (`npm run phone`); dev-only, ignored by `npm start`.
  allowedDevOrigins: ["**.ts.net"],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
