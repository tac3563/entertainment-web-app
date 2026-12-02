import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";
// Vercel's preview toolbar loads from vercel.live, and only previews show it.
const vercelLive = process.env.VERCEL_ENV === "preview" ? " https://vercel.live" : "";

/**
 * A CSP without nonces. Next's nonces would force every page to render dynamically, switching off
 * prerendering and Cache Components, so scripts are limited to this site and Next's inline ones.
 * The rest is tight: images only from TMDb, frames only YouTube's privacy-enhanced player, and no
 * one can frame Cue.
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}${vercelLive}`,
  `style-src 'self' 'unsafe-inline'${vercelLive}`,
  `img-src 'self' data: blob: https://image.tmdb.org${vercelLive ? `${vercelLive} https://vercel.com` : ""}`,
  `font-src 'self'${vercelLive ? `${vercelLive} https://assets.vercel.com` : ""}`,
  `connect-src 'self'${vercelLive ? `${vercelLive} wss://ws-us3.pusher.com` : ""}`,
  `frame-src https://www.youtube-nocookie.com${vercelLive}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  // Share uses the share sheet and clipboard; nothing needs the camera, microphone or location.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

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
  // Only the home hero goes through the optimiser (see TmdbImage's `optimise`); the rest load
  // straight from TMDb's CDN.
  images: {
    remotePatterns: [new URL("https://image.tmdb.org/t/p/w1280/**")],
    formats: ["image/avif", "image/webp"],
    // Next's defaults plus 200, so a 112px cast photo on a 1.75x screen (196 pixels) can use TMDb's
    // w185 portrait instead of the next step, 256, which only h632 covers.
    imageSizes: [32, 48, 64, 96, 128, 200, 256, 384],
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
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
