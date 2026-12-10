import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site-url";

// Titles and people link to more, so a crawler can walk all of TMDb, each new page an ISR write
// (ClaudeBot: 386K write units in two days, against Hobby's 200K). The Vercel Firewall also denies
// AI crawlers; this asks them not to try.
const AI_CRAWLERS = [
  "ClaudeBot",
  "anthropic-ai",
  "GPTBot",
  "CCBot",
  "Google-Extended",
  "Applebot-Extended",
  "PerplexityBot",
  "Bytespider",
  "Amazonbot",
  "meta-externalagent",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: AI_CRAWLERS, disallow: "/" },
      { userAgent: "*", allow: "/", disallow: ["/api/", "/room/", "/rooms", "/link/", "/list", "/watchlist"] },
    ],
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
