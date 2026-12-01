import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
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

export default function BrowsePage({ searchParams }: PageProps<"/browse">) {
  return (
    <Suspense
      fallback={
        <Section id="browse" as="h1" title={HEADING}>
          <BrowseFiltersSkeleton />
          <MediaGridSkeleton count={12} />
        </Section>
      }
    >
      <Browse searchParams={searchParams} />
    </Suspense>
  );
}

async function Browse({ searchParams }: Pick<PageProps<"/browse">, "searchParams">) {
  const [params, myServices] = await Promise.all([searchParams, getMyServices()]);
  const requested = parseBrowse(params, myServices);
  const region = await resolveRegion(requested.region ?? undefined);
  const [services, regionCodes] = await Promise.all([getServices(region), getWatchRegions()]);

  // Drop services that aren't offered in this country (e.g. after switching country).
  const offered = new Set(services.map((s) => s.id));
  const state: BrowseState = { ...requested, services: requested.services.filter((id) => offered.has(id)) };
  const selected = services.filter((s) => state.services.includes(s.id));
  const showingMine =
    myServices.length > 0 && state.services.length > 0 && state.services.every((id) => myServices.includes(id));

  const regions = [...new Set([region, ...regionCodes])]
    .map((code) => ({ code, name: regionName(code) }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <Section id="browse" as="h1" title={HEADING} action={<RegionSelect value={region} options={regions} />}>
      <p className="-mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-fg-soft">
        <span>{describe(selected, regionName(region), showingMine)}</span>
        <Link href="/services" className="font-medium text-accent hover:text-accent-soft">
          {myServices.length > 0 ? "Edit my services" : "Choose my services"}
        </Link>
      </p>
      <BrowseFilters state={state} services={services} />
      {/* Keyed on the filters, so changing one shows the skeleton straight away instead of stale
          results. The page isn't in the key, so "Load more" keeps what's on screen while it loads. */}
      <Suspense key={`${browseHref(state, { page: 1 })}|${region}`} fallback={<MediaGridSkeleton count={12} />}>
        <Results state={state} region={region} />
      </Suspense>
    </Section>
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
              className="text-accent hover:text-accent-soft"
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
