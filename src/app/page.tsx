import { Suspense } from "react";
import { BecauseYouSaved } from "@/components/because-you-saved";
import { FeaturedHero } from "@/components/featured-hero";
import { FilterTabs } from "@/components/filter-tabs";
import { MediaGrid, MediaGridSkeleton, Section } from "@/components/media-grid";
import { serviceBadges } from "@/components/service-badge";
import { Tonight } from "@/components/tonight";
import { TrendingRail } from "@/components/trending-rail";
import Link from "next/link";
import { getMyServices } from "@/lib/preferences";
import { resolveRegion } from "@/lib/region";
import { discoverTitles, getPopular, getTrailer, getTrending } from "@/lib/tmdb";
import type { MediaItem } from "@/types/media";

const HERO_COUNT = 4;

// All data here is cached, so the page is prerendered and refreshed hourly. "New on your services"
// depends on your services (a cookie), so it streams in on its own.
export default function HomePage() {
  return (
    <>
      <Tonight />
      {/* Outside Suspense, so the hero (the page's LCP image) is in the static shell. Inside a
          boundary it waits for React's reveal script, which batches reveals ~300ms apart. */}
      <Trending />
      <Suspense fallback={null}>
        <NewOnYourServices />
      </Suspense>
      {/* Your saved titles are in this browser, so this one fills in on the client. */}
      <BecauseYouSaved />
      <Suspense
        fallback={
          <Section id="popular" title="Popular right now">
            <MediaGridSkeleton />
          </Section>
        }
      >
        <Popular />
      </Suspense>
    </>
  );
}

async function Trending() {
  const trending = await getTrending();
  const withOverview = trending.filter((item) => item.overview);
  const hero = withOverview.slice(0, HERO_COUNT);
  const rail = trending.filter((item) => !hero.includes(item)).slice(0, 12);
  const trailers = await Promise.all(hero.map((item) => getTrailer(item.kind, item.id)));

  return (
    <>
      <FeaturedHero items={hero} trailers={trailers} />
      <Section id="trending" title="Trending this week">
        <TrendingRail items={rail} startRank={hero.length + 1} badges={serviceBadges(rail)} />
      </Section>
    </>
  );
}

/** The newest titles on your services, most recent first. A nudge to choose services if you haven't. */
async function NewOnYourServices() {
  const services = await getMyServices();
  if (services.length === 0) {
    return (
      <p className="rounded-panel border border-line bg-surface p-panel text-fg-soft">
        Choose the streaming services you have, and this is where what&apos;s new on them shows up.{" "}
        {/* Underlined as well as coloured, since it's inside a sentence (WCAG link-in-text-block). */}
        <Link
          href="/services"
          className="font-medium text-accent underline decoration-accent/45 underline-offset-3 hover:text-accent-soft hover:decoration-current"
        >
          Choose my services
        </Link>
      </p>
    );
  }

  const region = await resolveRegion(undefined);
  const { items } = await discoverTitles({ kinds: ["movie", "tv"], region, services, sort: "newest", page: 1 });
  const fresh = items.filter((item) => item.backdropPath).slice(0, 12);
  if (fresh.length === 0) return null;

  return (
    <Section
      id="new-on-yours"
      title="New on your services"
      action={
        <Link href="/browse?sort=newest" className="font-medium text-accent hover:text-accent-soft">
          See all
        </Link>
      }
    >
      <TrendingRail items={fresh} startRank={null} badges={serviceBadges(fresh)} label="New on your services" />
    </Section>
  );
}

function interleave(a: MediaItem[], b: MediaItem[], count: number) {
  return Array.from({ length: count }, (_, i) => (i % 2 ? b : a)[Math.floor(i / 2)]).filter(Boolean);
}

async function Popular() {
  const [movies, tv] = await Promise.all([getPopular("movie", 1), getPopular("tv", 1)]);
  const badges = serviceBadges([...movies.slice(0, 12), ...tv.slice(0, 12)]);

  return (
    <Section id="popular" title="Popular right now">
      <FilterTabs
        label="Filter by type"
        tabs={[
          { id: "all", label: "All", content: <MediaGrid items={interleave(movies, tv, 12)} badges={badges} /> },
          { id: "movie", label: "Movies", content: <MediaGrid items={movies.slice(0, 12)} badges={badges} /> },
          { id: "tv", label: "TV series", content: <MediaGrid items={tv.slice(0, 12)} badges={badges} /> },
        ]}
      />
    </Section>
  );
}
