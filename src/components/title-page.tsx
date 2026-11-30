import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { TmdbImage } from "@/components/tmdb-image";
import { ShareButton } from "@/components/share-button";
import { TrailerButton } from "@/components/trailer-button";
import { WatchlistButton } from "@/components/watchlist-button";
import { WhereToWatch, WhereToWatchSkeleton } from "@/components/where-to-watch";
import { site } from "@/config/site";
import { getMyServices } from "@/lib/preferences";
import { resolveRegion } from "@/lib/region";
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
        <TitleHeader kind={kind} params={params} />
      </Suspense>
      <Suspense fallback={<WhereToWatchSkeleton />}>
        <TitleWhereToWatch kind={kind} params={params} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

function formatRuntime(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h}h${m ? ` ${m}m` : ""}` : `${m}m`;
}

async function TitleHeader({ kind, params }: { kind: MediaKind; params: Params }) {
  const title = await loadTitle(kind, params);
  const meta = [
    title.year,
    kindLabel(title.kind),
    title.runtimeMinutes ? formatRuntime(title.runtimeMinutes) : null,
    title.seasons ? `${title.seasons} ${title.seasons === 1 ? "season" : "seasons"}` : null,
    ...title.genres.slice(0, 3),
  ].filter((part) => part !== null);

  return (
    <section aria-labelledby="title-heading" className="relative flex min-h-[min(480px,75vh)] items-end overflow-hidden rounded-[28px] bg-raised">
      <TmdbImage path={title.backdropPath} alt="" sizes="(min-width: 1360px) 1264px, 100vw" priority />
      <div
        aria-hidden
        className="absolute inset-0 bg-[linear-gradient(90deg,rgb(10_12_18/0.92)_0%,rgb(10_12_18/0.55)_45%,rgb(10_12_18/0)_75%),linear-gradient(0deg,rgb(10_12_18/0.85)_0%,rgb(10_12_18/0)_50%)]"
      />
      <div className="relative flex max-w-[680px] animate-rise flex-col gap-4.5 p-[clamp(24px,4vw,56px)]">
        <h1
          id="title-heading"
          className="font-display text-[clamp(40px,5.5vw,76px)] leading-[0.95] font-extrabold tracking-[-0.045em] text-balance"
        >
          {title.title}
        </h1>
        <p className="flex flex-wrap gap-x-3.5 gap-y-1.5 font-mono text-[13px] text-fg-soft">
          {meta.map((part) => (
            <span key={part}>{part}</span>
          ))}
          {title.rating && <span>★ {title.rating}</span>}
        </p>
        {title.tagline && <p className="font-display text-lg text-accent-soft">{title.tagline}</p>}
        {title.overview && <p className="max-w-[60ch] text-base text-fg-soft">{title.overview}</p>}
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

function TitleHeaderSkeleton() {
  return <div className="min-h-[min(480px,75vh)] animate-pulse rounded-[28px] bg-raised" aria-busy aria-label="Loading" />;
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
