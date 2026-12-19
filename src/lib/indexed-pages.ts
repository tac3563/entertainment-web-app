import "server-only";
import { getPopular, getPopularPeople, getTrending } from "@/lib/tmdb";
import { personHref, titleHref } from "@/types/media";

export type IndexedPages = {
  titles: string[];
  people: string[];
};

/**
 * The title and person pages search engines may crawl: this week's trending and popular titles,
 * and the most popular people. Every other id renders on first visit and stays cached, so letting
 * crawlers follow links between them walks all of TMDb, each page an ISR write and origin transfer.
 */
export async function getIndexedPages(): Promise<IndexedPages> {
  const [trending, movies, tv, people] = await Promise.all([getTrending(), getPopular("movie", 1), getPopular("tv", 1), getPopularPeople()]);
  const titles = new Set([...trending, ...movies, ...tv].map(titleHref));

  return {
    titles: [...titles],
    people: people.slice(0, 20).map(personHref),
  };
}
