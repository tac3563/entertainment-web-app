import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
  async redirects() {
    return [
      { source: "/bookmarked", destination: "/watchlist", permanent: true },
      // Browse covers these with its type filter, so old links land on the same titles there.
      { source: "/movies", destination: "/browse?type=movie", permanent: true },
      { source: "/tv-shows", destination: "/browse?type=tv", permanent: true },
    ];
  },
};

export default nextConfig;
