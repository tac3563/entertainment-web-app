import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense, ViewTransition } from "react";
import { CastList } from "@/components/cast-list";
import { FinishesAt } from "@/components/finishes-at";
import { MediaGrid, Section } from "@/components/media-grid";
import { serviceBadges } from "@/components/service-badge";
import { TmdbImage } from "@/components/tmdb-image";
import { ShareButton } from "@/components/share-button";
import { TrailerButton } from "@/components/trailer-button";
import { WatchlistButton } from "@/components/watchlist-button";
import { WhereToWatch, WhereToWatchSkeleton } from "@/components/where-to-watch";
import { site } from "@/config/site";
import { MORPH_CLASS, morphName } from "@/lib/morph";
import { getMyServices } from "@/lib/preferences";
import { regionName, resolveRegion } from "@/lib/region";
import { getPopular, getTitle, getTrending } from "@/lib/tmdb";
import { kindLabel, toMediaItem, type MediaKind, type TitleDetails } from "@/types/media";

// Shared by /movie/[id] and /tv/[id], which differ only in `kind`.

type Params = Promise<{ id: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function loadTitle(kind: MediaKind, params: Params): Promise<TitleDetails> {
  const { id } = await params;
  if (!/^\d{1,10}$/.test(id)) notFound();
  const title = await getTitle(kind, Number(id));
  if (!title) notFound();
  return title;
}

/** Prerender this week's trending titles. The rest render on first visit, then stay cached. */
export async function titleStaticParams(kind: MediaKind) {
  const trending = (await getTrending()).filter((item) => item.kind === kind);
  const items = trending.length > 0 ? trending : await getPopular(kind, 1);
  return items.slice(0, 10).map((item) => ({ id: String(item.id) }));
}

export async function titleMetadata(kind: MediaKind, params: Params): Promise<Metadata> {
  const title = await loadTitle(kind, params);
  const name = title.year ? `${title.title} (${title.year})` : title.title;
  const description = title.tagline ?? (title.overview || undefined);
  return {
    title: name,
    description,
    // A page's openGraph replaces the layout's, so the shared fields are repeated here.
    // The image comes from the route's opengraph-image.tsx.
    openGraph: {
      title: name,
      description,
      siteName: site.title,
      type: kind === "movie" ? "video.movie" : "video.tv_show",
      locale: "en_GB",
    },
    twitter: { card: "summary_large_image", title: name, description },
  };
}

export function TitlePage({ kind, params, searchParams }: { kind: MediaKind; params: Params; searchParams: SearchParams }) {
  return (
    <>
      <Suspense fallback={<TitleHeaderSkeleton />}>
        <TitleHeader kind={kind} params={params} searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<WhereToWatchSkeleton />}>
        <TitleWhereToWatch kind={kind} params={params} searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={null}>
        <TitleMore kind={kind} params={params} />
      </Suspense>
    </>
  );
}

function formatRuntime(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h}h${m ? ` ${m}m` : ""}` : `${m}m`;
}

/** What a series asks of you: "Limited series · 6 episodes", or "3 seasons · 24 episodes · Ended". */
function seriesCommitment(title: TitleDetails): string[] {
  const episodes = title.episodes ? `${title.episodes} ${title.episodes === 1 ? "episode" : "episodes"}` : null;
  if (title.run === "limited") return ["Limited series", episodes].filter((part) => part !== null);
  const seasons = title.seasons ? `${title.seasons} ${title.seasons === 1 ? "season" : "seasons"}` : null;
  const run = title.run === "returning" ? "Returning" : title.run === "ended" ? "Ended" : null;
  return [seasons, episodes, run].filter((part) => part !== null);
}

/** Structured data for search engines: https://schema.org/Movie and https://schema.org/TVSeries. */
function titleJsonLd(title: TitleDetails) {
  return {
    "@context": "https://schema.org",
    "@type": title.kind === "movie" ? "Movie" : "TVSeries",
    name: title.title,
    description: title.overview || undefined,
    image: title.backdropPath ? `https://image.tmdb.org/t/p/w1280${title.backdropPath}` : undefined,
    genre: title.genres.length > 0 ? title.genres : undefined,
    datePublished: title.year ? String(title.year) : undefined,
    duration: title.runtimeMinutes ? `PT${Math.floor(title.runtimeMinutes / 60)}H${title.runtimeMinutes % 60}M` : undefined,
    numberOfSeasons: title.seasons ?? undefined,
    numberOfEpisodes: title.episodes ?? undefined,
    actor: title.cast.length > 0 ? title.cast.slice(0, 6).map((member) => ({ "@type": "Person", name: member.name })) : undefined,
    aggregateRating: title.rating
      ? { "@type": "AggregateRating", ratingValue: title.rating, bestRating: "10", ratingCount: title.voteCount }
      : undefined,
  };
}

async function TitleHeader({ kind, params, searchParams }: { kind: MediaKind; params: Params; searchParams: SearchParams }) {
  const title = await loadTitle(kind, params);
  const meta = [
    title.year,
    kindLabel(title.kind),
    title.runtimeMinutes ? formatRuntime(title.runtimeMinutes) : null,
    ...seriesCommitment(title),
    ...title.genres.slice(0, 3),
  ].filter((part) => part !== null);

  return (
    <section aria-labelledby="title-heading" className="relative flex min-h-[min(480px,75vh)] items-end overflow-hidden rounded-panel bg-raised">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(titleJsonLd(title)).replace(/</g, "\\u003c") }}
      />
      {/* Shares a name with the card that was tapped, so the card's image morphs into this one. */}
      <ViewTransition name={morphName(title.key)} share={MORPH_CLASS} default="none">
        <div className="absolute inset-0">
          <TmdbImage path={title.backdropPath} alt="" sizes="(min-width: 1360px) 1264px, 100vw" priority />
        </div>
      </ViewTransition>
      <div
        aria-hidden
        className="absolute inset-0 bg-[linear-gradient(90deg,rgb(10_12_18/0.92)_0%,rgb(10_12_18/0.55)_45%,rgb(10_12_18/0)_75%),linear-gradient(0deg,rgb(10_12_18/0.85)_0%,rgb(10_12_18/0)_50%)]"
      />
      <div className="relative flex max-w-[680px] animate-rise flex-col gap-4.5 p-hero">
        <h1
          id="title-heading"
          className="font-display text-display-xl leading-display font-extrabold tracking-display text-balance"
        >
          {title.title}
        </h1>
        <p className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 font-mono text-meta text-fg-soft">
          {/* The age rating depends on the visitor's country, so it streams in on its own. */}
          <Suspense fallback={null}>
            <Certification certifications={title.certifications} searchParams={searchParams} />
          </Suspense>
          {meta.map((part) => (
            <span key={part}>{part}</span>
          ))}
          {title.rating && <span>★ {title.rating}</span>}
          {title.runtimeMinutes && <FinishesAt minutes={title.runtimeMinutes} />}
        </p>
        {title.tagline && <p className="font-display text-lg text-accent-soft">{title.tagline}</p>}
        {title.overview && <p className="max-w-measure text-base text-fg-soft">{title.overview}</p>}
        <div className="flex flex-wrap gap-3 pt-1.5">
          {title.trailer && <TrailerButton trailer={title.trailer} title={title.title} />}
          <WatchlistButton item={toMediaItem(title)} variant="pill" />
          {/* No path: shares the page as it is, so a picked country (?region=) goes with it. */}
          <ShareButton title={title.year ? `${title.title} (${title.year})` : title.title} />
        </div>
      </div>
    </section>
  );
}

async function Certification({ certifications, searchParams }: { certifications: Record<string, string>; searchParams: SearchParams }) {
  const region = await resolveRegion((await searchParams).region);
  const rating = certifications[region];
  if (!rating) return null;
  return (
    <span className="rounded-md border border-fg-soft/50 px-1.5 leading-5 text-fg" title={`Age rating in ${regionName(region)}`}>
      <span className="sr-only">Rated </span>
      {rating}
    </span>
  );
}

/** Who's in it, and what to watch next if you liked it. */
async function TitleMore({ kind, params }: { kind: MediaKind; params: Params }) {
  const title = await loadTitle(kind, params);
  return (
    <>
      {title.cast.length > 0 && (
        <Section id="cast" title="Cast">
          <CastList cast={title.cast} />
        </Section>
      )}
      {title.similar.length > 0 && (
        <Section id="similar" title="More like this">
          <MediaGrid items={title.similar.slice(0, 8)} badges={serviceBadges(title.similar.slice(0, 8))} />
        </Section>
      )}
    </>
  );
}

function TitleHeaderSkeleton() {
  return <div className="min-h-[min(480px,75vh)] animate-pulse rounded-panel bg-raised" aria-busy aria-label="Loading" />;
}

async function TitleWhereToWatch({
  kind,
  params,
  searchParams,
}: {
  kind: MediaKind;
  params: Params;
  searchParams: SearchParams;
}) {
  const [title, region, myServices] = await Promise.all([
    loadTitle(kind, params),
    searchParams.then((search) => resolveRegion(search.region)),
    getMyServices(),
  ]);
  return <WhereToWatch title={title} region={region} myServices={myServices} />;
}
