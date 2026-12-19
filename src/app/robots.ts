import type { MetadataRoute } from "next";
import { getIndexedPages } from "@/lib/indexed-pages";
import { siteUrl } from "@/lib/site-url";

// Titles and people link to more, so a crawler can walk all of TMDb, each new page an ISR write
// (ClaudeBot: 386K write units in two days, against Hobby's 200K). The Vercel Firewall also denies
// AI crawlers; this asks them not to try.
const AI_CRAWLERS = [
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "anthropic-ai",
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "CCBot",
  "Google-Extended",
  "Applebot-Extended",
  "PerplexityBot",
  "Perplexity-User",
  "Bytespider",
  "Amazonbot",
  "meta-externalagent",
  "FacebookBot",
  "cohere-ai",
  "Diffbot",
];

// SEO tools crawl as hard as search engines but bring no visitors, and some pass Bot Protection as
// verified bots.
const SEO_CRAWLERS = ["AhrefsBot", "SemrushBot", "MJ12bot", "DotBot", "PetalBot", "DataForSeoBot", "BLEXBot"];

// Search crawlers walked them too after AI crawlers were blocked (20 GB of Fast Origin Transfer in a
// month, against Hobby's 10 GB), so they only get the title and person pages in the sitemap. The
// longer, `$`-anchored allow beats the folder disallow for exactly those paths.
const TITLE_AND_PERSON_FOLDERS = ["/movie/", "/tv/", "/person/"];

// Every filter on Browse and Pick is a link and every search is a URL, so their query strings make
// endless pages that each render on the server. Crawlers get the plain pages only.
const QUERY_PAGES = ["/browse?", "/pick?", "/search"];

export default async function robots(): Promise<MetadataRoute.Robots> {
  // Previews and the staging branch use the same TMDb key and team usage, and aren't for search.
  if (process.env.VERCEL_ENV === "preview") return { rules: { userAgent: "*", disallow: "/" } };

  const { titles, people } = await getIndexedPages();
  const indexed = [...titles, ...people].map((path) => `${path}$`);

  return {
    rules: [
      { userAgent: [...AI_CRAWLERS, ...SEO_CRAWLERS], disallow: "/" },
      {
        userAgent: "*",
        allow: ["/", ...indexed],
        disallow: ["/api/", "/room/", "/rooms", "/link/", "/list", "/watchlist", ...TITLE_AND_PERSON_FOLDERS, ...QUERY_PAGES],
      },
    ],
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
