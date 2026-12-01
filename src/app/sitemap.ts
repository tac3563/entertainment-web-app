import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site-url";
import { getPopular, getPopularPeople, getTrending } from "@/lib/tmdb";
import { personHref, titleHref } from "@/types/media";

// The public pages, plus the titles and people most likely to be searched for this week. Personal
// pages (My cue, rooms, shared lists) are left out: they're per-visitor or behind an unguessable link.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [trending, movies, tv, people] = await Promise.all([getTrending(), getPopular("movie", 1), getPopular("tv", 1), getPopularPeople()]);
  const base = siteUrl();
  const titles = [...new Map([...trending, ...movies, ...tv].map((item) => [item.key, item])).values()];

  return [
    { url: `${base}/`, changeFrequency: "daily", priority: 1 },
    { url: `${base}/browse`, changeFrequency: "daily", priority: 0.8 },
    { url: `${base}/pick`, changeFrequency: "weekly", priority: 0.6 },
    ...titles.map((item) => ({ url: `${base}${titleHref(item)}`, changeFrequency: "weekly" as const, priority: 0.5 })),
    ...people.slice(0, 20).map((person) => ({ url: `${base}${personHref(person)}`, changeFrequency: "monthly" as const, priority: 0.3 })),
  ];
}
