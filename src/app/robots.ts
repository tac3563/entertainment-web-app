import type { MetadataRoute } from "next";
import { getIndexedPages } from "@/lib/indexed-pages";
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

// Search crawlers walked them too after AI crawlers were blocked (20 GB of Fast Origin Transfer in a
// month, against Hobby's 10 GB), so they only get the title and person pages in the sitemap. The
// longer, `$`-anchored allow beats the folder disallow for exactly those paths.
const TITLE_AND_PERSON_FOLDERS = ["/movie/", "/tv/", "/person/"];

export default async function robots(): Promise<MetadataRoute.Robots> {
  const { titles, people } = await getIndexedPages();
  const indexed = [...titles, ...people].map((path) => `${path}$`);

  return {
    rules: [
      { userAgent: AI_CRAWLERS, disallow: "/" },
      {
        userAgent: "*",
        allow: ["/", ...indexed],
        disallow: ["/api/", "/room/", "/rooms", "/link/", "/list", "/watchlist", ...TITLE_AND_PERSON_FOLDERS],
      },
    ],
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
