import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every page is per-user and loads its data in the browser through the BFF,
  // so there is nothing to prerender: no cacheComponents / partial prefetching.
  poweredByHeader: false,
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