import type { MetadataRoute } from "next";
import { getIndexedPages } from "@/lib/indexed-pages";
import { siteUrl } from "@/lib/site-url";

// The public pages, plus the titles and people most likely to be searched for this week. Personal
// pages (My cue, rooms, shared lists) are left out: they're per-visitor or behind an unguessable link.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { titles, people } = await getIndexedPages();
  const base = siteUrl();

  return [
    { url: `${base}/`, changeFrequency: "daily", priority: 1 },
    { url: `${base}/browse`, changeFrequency: "daily", priority: 0.8 },
    { url: `${base}/pick`, changeFrequency: "weekly", priority: 0.6 },
    ...titles.map((path) => ({ url: `${base}${path}`, changeFrequency: "weekly" as const, priority: 0.5 })),
    ...people.map((path) => ({ url: `${base}${path}`, changeFrequency: "monthly" as const, priority: 0.3 })),
  ];
}
