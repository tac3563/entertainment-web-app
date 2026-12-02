import type { Metadata } from "next";
import Link from "next/link";
import { cache, Suspense } from "react";
import { BrowseFilters, BrowseFiltersSkeleton } from "@/components/browse-filters";
import { LoadMore } from "@/components/load-more";
import { MediaGrid, MediaGridSkeleton, Section } from "@/components/media-grid";
import { serviceBadges } from "@/components/service-badge";
import { RegionSelect } from "@/components/region-select";
import { StartVote } from "@/components/start-vote";
import { browseHref, browseKinds, GENRES, LENGTHS, MAX_PAGE, parseBrowse, RATINGS, type BrowseState } from "@/lib/browse";
import { getMyServices } from "@/lib/preferences";
import { regionName, resolveRegion } from "@/lib/region";
import { MAX_POOL } from "@/lib/rooms";
import { discoverTitles, getServices, getWatchRegions } from "@/lib/tmdb";
import type { Provider } from "@/types/media";

export const metadata: Metadata = {
  title: "Browse",
  description: "Find films and TV streaming on your services, sorted by what's popular, new or top rated.",
};

const HEADING = "Browse";

type SearchParams = PageProps<"/browse">["searchParams"];

/**
 * What this visit browses: the filters from the URL and your services, in your country. Cached per
 * request, so the parts of the page that stream in separately share one lookup.
 */
const loadBrowse = cache(async (searchParams: SearchParams) => {
  const [params, myServices] = await Promise.all([searchParams, getMyServices()]);
  const requested = parseBrowse(params, myServices);
  const region = await resolveRegion(requested.region ?? undefined);
  const [services, regionCodes] = await Promise.all([getServices(region), getWatchRegions()]);

  // Drop services that aren't offered in this country (e.g. after switching country).
  const offered = new Set(services.map((s) => s.id));
  const state: BrowseState = { ...requested, services: requested.services.filter((id) => offered.has(id)) };
  return { state, region, services, regionCodes, myServices };
});

// The heading and the description's paragraph are in the static shell, and the details stream into
// them. Streamed boundaries are revealed at least 300ms apart, so the paragraph (the page's largest
// text on phones) would otherwise appear late; filling in an element that has already painted
// doesn't move its first paint.
export default function BrowsePage({ searchParams }: PageProps<"/browse">) {
  return (
    <Section
      id="browse"
      as="h1"
      title={HEADING}
      action={
        <Suspense fallback={null}>
          <BrowseRegionSelect searchParams={searchParams} />
        </Suspense>
      }
    >
      <p className="-mt-2 text-fg-soft">
        <Suspense fallback={describe([], "your country", false)}>
          <BrowseDescription searchParams={searchParams} />
        </Suspense>
      </p>
      <Suspense
        fallback={
          <>
            <BrowseFiltersSkeleton />
            <MediaGridSkeleton count={12} />
          </>
        }
      >
        <BrowseResults searchParams={searchParams} />
      </Suspense>
    </Section>
  );
}

async function BrowseRegionSelect({ searchParams }: { searchParams: SearchParams }) {
  const { region, regionCodes } = await loadBrowse(searchParams);
  const regions = [...new Set([region, ...regionCodes])]
    .map((code) => ({ code, name: regionName(code) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return <RegionSelect value={region} options={regions} />;
}

async function BrowseDescription({ searchParams }: { searchParams: SearchParams }) {
  const { state, region, services, myServices } = await loadBrowse(searchParams);
  const selected = services.filter((s) => state.services.includes(s.id));
  const showingMine =
    myServices.length > 0 && state.services.length > 0 && state.services.every((id) => myServices.includes(id));

  return (
    <>
      {describe(selected, regionName(region), showingMine)}{" "}
      <Link href="/services" className="ml-1.5 font-medium link-inline">
        {myServices.length > 0 ? "Edit my services" : "Choose my services"}
      </Link>
    </>
  );
}

async function BrowseResults({ searchParams }: { searchParams: SearchParams }) {
  const { state, region, services } = await loadBrowse(searchParams);
  return (
    <>
      <BrowseFilters state={state} services={services} />
      {/* The cards' titles are h3s, so the results need an h2 between them and the page's h1. */}
      <h2 className="sr-only">Results</h2>
      {/* Keyed on the filters, so changing one shows the skeleton straight away instead of stale
          results. The page isn't in the key, so "Load more" keeps what's on screen while it loads. */}
      <Suspense key={`${browseHref(state, { page: 1 })}|${region}`} fallback={<MediaGridSkeleton count={12} />}>
        <Results state={state} region={region} />
      </Suspense>
    </>
  );
}

function describe(selected: Provider[], country: string, mine: boolean) {
  if (selected.length === 0) return `Everything included with a subscription, or free, in ${country}.`;
  const names = selected.map((s) => s.name);
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} or ${names.at(-1)}`;
  return `Included with ${mine ? "your services: " : ""}${list}, or free, in ${country}.`;
}

async function Results({ state, region }: { state: BrowseState; region: string }) {
  const genre = GENRES.find((g) => g.id === state.genre);
  const options = {
    kinds: browseKinds(state),
    region,
    services: state.services,
    sort: state.sort,
    genre: genre && { movie: "movie" in genre ? genre.movie : undefined, tv: "tv" in genre ? genre.tv : undefined },
    maxRuntime: state.type === "tv" ? undefined : LENGTHS.find((l) => l.id === state.length)?.minutes,
    era: state.era ?? undefined,
    minRating: RATINGS.find((r) => r.id === state.rating)?.min,
  };

  // Every page up to `?page=`, each cached on its own, so "Load more" only fetches the new one.
  const pages = await Promise.all(
    Array.from({ length: state.page }, (_, i) => discoverTitles({ ...options, page: i + 1 })),
  );
  const { total, pages: available } = pages[0];
  // Popularity shifts between requests, so a title can appear on two pages.
  const seen = new Set<string>();
  const items = pages.flatMap((p) => p.items).filter((item) => !seen.has(item.key) && seen.add(item.key));
  const hasMore = state.page < Math.min(available, MAX_PAGE);

  return (
    <div className="flex flex-col gap-4">
      {items.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-mono text-xs text-muted" aria-live="polite">
            {total.toLocaleString("en-GB")} {total === 1 ? "title" : "titles"}
          </p>
          {/* Match mode: the group votes through what's on screen, most popular first. */}
          <StartVote
            keys={items.map((item) => item.key).slice(0, MAX_POOL)}
            lists={0}
            label={`Vote on these ${Math.min(items.length, MAX_POOL)} together`}
          />
        </div>
      )}
      <MediaGrid
        items={items}
        badges={serviceBadges(items)}
        empty={
          <>
            Nothing matches these filters.{" "}
            {/* Keeps the country, type and sort: those rarely cause an empty result. */}
            <Link
              href={browseHref(state, { services: [], genre: null, length: null, era: null, rating: null })}
              className="link-inline"
            >
              Clear filters
            </Link>
          </>
        }
      />
      {hasMore && <LoadMore href={browseHref(state, { page: state.page + 1 })} />}
    </div>
  );
}
