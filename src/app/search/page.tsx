import type { Metadata } from "next";
import Link from "next/link";
import { cache, Suspense } from "react";
import { ChipLink, Segmented, SegmentLink } from "@/components/filter-links";
import { LoadMore } from "@/components/load-more";
import { MediaGrid, MediaGridSkeleton, Section } from "@/components/media-grid";
import { PeopleGrid } from "@/components/person-card";
import { serviceBadges } from "@/components/service-badge";
import { MAX_PAGE, TYPES } from "@/lib/browse";
import { getMyServices } from "@/lib/preferences";
import { resolveRegion } from "@/lib/region";
import { parseSearch, searchHref, type SearchState } from "@/lib/search";
import { getStreamingIds, getTrending, searchMedia } from "@/lib/tmdb";
import type { MediaItem } from "@/types/media";

export const metadata: Metadata = { title: "Search" };

const MAX_PEOPLE = 6;

type SearchParams = PageProps<"/search">["searchParams"];

/** Only the titles included with one of `services` in `region`. Each check is a small cached request. */
async function onServices(titles: MediaItem[], services: number[], region: string): Promise<MediaItem[]> {
  const streaming = await Promise.all(titles.map((title) => getStreamingIds(title.kind, title.id, region)));
  return titles.filter((_, i) => streaming[i].some((id) => services.includes(id)));
}

/** The search in the URL and its results. Cached per request, so the heading and body share it. */
const loadSearch = cache(async (searchParams: SearchParams) => {
  const [params, myServices] = await Promise.all([searchParams, getMyServices()]);
  const state = parseSearch(params);
  if (!state.q) return { state, myServices, results: null };

  // Every page up to `?page=`, each cached on its own, so "Load more" only fetches the new one.
  const [region, ...pages] = await Promise.all([
    resolveRegion(undefined),
    ...Array.from({ length: state.page }, (_, i) => searchMedia(state.q, { type: state.type, page: i + 1 })),
  ]);
  const seen = new Set<string>();
  const found = pages.flatMap((page) => page.titles).filter((item) => !seen.has(item.key) && seen.add(item.key));
  const titles = state.services.length > 0 ? await onServices(found, state.services, region) : found;
  const filtered = state.type !== "all" || state.services.length > 0;
  const people = filtered ? [] : pages[0].people.slice(0, MAX_PEOPLE);
  const hasMore = state.page < Math.min(pages[0].pages, MAX_PAGE);
  const nothing = titles.length === 0 && people.length === 0 && !filtered;
  return { state, myServices, results: { titles, people, filtered, hasMore, nothing, personFirst: pages[0].personFirst } };
});

// The heading is in the static shell and only its text streams in. Streamed boundaries are revealed
// at least 300ms apart, so a heading inside one (the page's largest text) would appear late;
// filling in an element that has already painted doesn't move its first paint.
export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <div className="flex flex-col gap-2">
      <h1 className="font-display text-display-md leading-tight font-bold tracking-heading text-balance">
        <Suspense fallback="Searching…">
          <SearchHeading searchParams={searchParams} />
        </Suspense>
      </h1>
      <Suspense
        fallback={
          <div className="pt-8">
            <MediaGridSkeleton />
          </div>
        }
      >
        <SearchBody searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function SearchHeading({ searchParams }: { searchParams: SearchParams }) {
  const { state, results } = await loadSearch(searchParams);
  if (!results) return "Search";
  return results.nothing ? `Nothing for “${state.q}”` : `Results for “${state.q}”`;
}

async function SearchBody({ searchParams }: { searchParams: SearchParams }) {
  const { state, myServices, results } = await loadSearch(searchParams);

  if (!results) {
    return (
      <div className="flex flex-col gap-14 pt-3">
        <p className="text-muted">Type a film, TV series or person in the search box above, or press ⌘K anywhere.</p>
        <TrendingSuggestions title="Trending this week" />
      </div>
    );
  }

  if (results.nothing) {
    const words = state.q.split(/\s+/);
    return (
      <div className="flex flex-col gap-14 pt-3">
        <p className="text-fg-soft">
          Check the spelling, or try fewer words.{" "}
          {words.length > 1 && (
            <Link href={searchHref(state, { q: words[0] })} className="link-inline">
              Search for &ldquo;{words[0]}&rdquo;
            </Link>
          )}
        </p>
        <TrendingSuggestions title="Or something trending" />
      </div>
    );
  }

  const { titles, people, filtered, hasMore, personFirst } = results;
  const count = [
    `${titles.length}${hasMore ? "+" : ""} ${titles.length === 1 ? "title" : "titles"}`,
    people.length > 0 && `${people.length} ${people.length === 1 ? "person" : "people"}`,
  ]
    .filter(Boolean)
    .join(", ");

  const titleSection = (
    <Section key="titles" id="search-titles" title="Films and series">
      <div className="flex flex-col gap-6">
        <MediaGrid
          items={titles}
          badges={serviceBadges(titles)}
          empty={
            state.services.length > 0
              ? `None of the matches for “${state.q}” are on these services${hasMore ? " so far: load more to keep looking" : ""}.`
              : `No ${state.type === "all" ? "films or TV series" : state.type === "movie" ? "films" : "TV series"} match “${state.q}”. Try a shorter or different spelling.`
          }
        />
        {hasMore && <LoadMore href={searchHref(state, { page: state.page + 1 })} />}
      </div>
    </Section>
  );
  const peopleSection = people.length > 0 && (
    <Section key="people" id="search-people" title="People">
      <PeopleGrid people={people} />
    </Section>
  );

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-5">
        <p className="font-mono text-xs text-muted" aria-live="polite">
          {count}
        </p>
        <SearchFilters state={state} myServices={myServices} />
      </div>
      {/* TMDb's best match leads: people first for a search like "nolan". */}
      {personFirst && !filtered ? [peopleSection, titleSection] : [titleSection, peopleSection]}
    </div>
  );
}

async function TrendingSuggestions({ title }: { title: string }) {
  const trending = (await getTrending()).slice(0, 8);
  return (
    <Section id="search-trending" title={title}>
      <MediaGrid items={trending} badges={serviceBadges(trending)} />
    </Section>
  );
}

function SearchFilters({ state, myServices }: { state: SearchState; myServices: number[] }) {
  const servicesOn = state.services.length > 0;
  const mine = servicesOn && state.services.join(",") === [...myServices].sort((a, b) => a - b).join(",");
  // Shown when you have services saved, or when a shared link already filters by someone's.
  const canFilterServices = myServices.length > 0 || servicesOn;

  return (
    <div role="group" aria-label="Filter results" className="flex flex-wrap items-center gap-3">
      <Segmented>
        {TYPES.map((type) => (
          <SegmentLink key={type.id} href={searchHref(state, { type: type.id })} active={state.type === type.id}>
            {type.label}
          </SegmentLink>
        ))}
      </Segmented>
      {canFilterServices && (
        <ChipLink href={searchHref(state, { services: servicesOn ? [] : myServices })} active={servicesOn}>
          {servicesOn && !mine ? `On ${state.services.length} shared ${state.services.length === 1 ? "service" : "services"}` : "On my services"}
        </ChipLink>
      )}
    </div>
  );
}
