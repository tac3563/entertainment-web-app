import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BrowseFilters, BrowseFiltersSkeleton } from "@/components/browse-filters";
import { MediaGrid, MediaGridSkeleton, Section } from "@/components/media-grid";
import { RegionSelect } from "@/components/region-select";
import { browseHref, browseKinds, parseBrowse, type BrowseState } from "@/lib/browse";
import { regionName, resolveRegion } from "@/lib/region";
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
  const requested = parseBrowse(await searchParams);
  const region = await resolveRegion(requested.region ?? undefined);
  const [services, regionCodes] = await Promise.all([getServices(region), getWatchRegions()]);

  // Drop services that aren't offered in this country (e.g. after switching country).
  const offered = new Set(services.map((s) => s.id));
  const state: BrowseState = { ...requested, services: requested.services.filter((id) => offered.has(id)) };
  const selected = services.filter((s) => state.services.includes(s.id));

  const regions = [...new Set([region, ...regionCodes])]
    .map((code) => ({ code, name: regionName(code) }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <Section id="browse" as="h1" title={HEADING} action={<RegionSelect value={region} options={regions} />}>
      <p className="-mt-2 text-fg-soft">{describe(selected, regionName(region))}</p>
      <BrowseFilters state={state} services={services} />
      {/* Keyed on the filters, so changing one shows the skeleton straight away instead of stale results. */}
      <Suspense key={`${browseHref(state)}|${region}`} fallback={<MediaGridSkeleton count={12} />}>
        <Results state={state} region={region} />
      </Suspense>
    </Section>
  );
}

function describe(selected: Provider[], country: string) {
  if (selected.length === 0) return `Everything included with a subscription, or free, in ${country}.`;
  const names = selected.map((s) => s.name);
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} or ${names.at(-1)}`;
  return `Included with ${list}, or free, in ${country}.`;
}

async function Results({ state, region }: { state: BrowseState; region: string }) {
  const { items, total } = await discoverTitles({
    kinds: browseKinds(state.type),
    region,
    services: state.services,
    sort: state.sort,
  });

  return (
    <div className="flex flex-col gap-4">
      {items.length > 0 && (
        <p className="font-mono text-xs text-muted" aria-live="polite">
          {total.toLocaleString("en-GB")} {total === 1 ? "title" : "titles"}
        </p>
      )}
      <MediaGrid
        items={items}
        empty={
          <>
            Nothing matches these filters.{" "}
            {state.services.length > 0 ? (
              <Link href={browseHref(state, { services: [] })} className="text-accent hover:text-accent-soft">
                Try any service
              </Link>
            ) : (
              <Link href="/browse" className="text-accent hover:text-accent-soft">
                Clear filters
              </Link>
            )}
          </>
        }
      />
    </div>
  );
}
