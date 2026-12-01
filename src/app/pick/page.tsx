import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PendingOverlay } from "@/components/link-pending";
import { Picker } from "@/components/picker";
import { TYPES } from "@/lib/browse";
import { MOODS, parsePick, PICK_MIN_RATING, pickHref, pickKinds, type PickState } from "@/lib/pick";
import { getMyServices } from "@/lib/preferences";
import { regionName, resolveRegion } from "@/lib/region";
import { discoverTitles } from "@/lib/tmdb";
import type { MediaItem } from "@/types/media";

export const metadata: Metadata = {
  title: "Pick something for me",
  description: "Choose a mood and get one well-rated film or series on your services that you haven't saved before.",
};

/** Pages of popular titles a pick is drawn from: deep enough to surprise, shallow enough to be good. */
const POOL_PAGES = 3;

export default function PickPage({ searchParams }: PageProps<"/pick">) {
  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-3">
        <h1 className="font-display text-[clamp(40px,5vw,64px)] leading-none font-extrabold tracking-[-0.045em]">
          Pick something for me
        </h1>
        <p className="max-w-[60ch] text-fg-soft">
          For when nobody wants to choose. Pick a mood, and get one well-rated title on your services that you haven&apos;t
          saved before.
        </p>
      </div>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-3xl bg-surface" aria-hidden />}>
        <PickContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function PickContent({ searchParams }: Pick<PageProps<"/pick">, "searchParams">) {
  const [params, myServices] = await Promise.all([searchParams, getMyServices()]);
  const state = parsePick(params);
  const region = await resolveRegion(undefined);
  const mood = MOODS.find((m) => m.id === state.mood);

  return (
    <div className="flex flex-col gap-10">
      <PickOptions state={state} />
      {mood && (
        <Suspense key={pickHref(state)} fallback={<div className="h-14 w-48 animate-pulse rounded-full bg-raised" aria-hidden />}>
          <Pool state={state} services={myServices} region={region} moodLabel={mood.label} />
        </Suspense>
      )}
      {myServices.length === 0 && (
        <p className="text-muted">
          Picks come from everything streaming in {regionName(region)}.{" "}
          <Link href="/services" className="text-accent hover:text-accent-soft">
            Choose your services
          </Link>{" "}
          to only get what you can watch.
        </p>
      )}
    </div>
  );
}

async function Pool({ state, services, region, moodLabel }: { state: PickState; services: number[]; region: string; moodLabel: string }) {
  const mood = MOODS.find((m) => m.id === state.mood);
  if (!mood) return null;
  const kinds = pickKinds(mood, state.type);
  if (kinds.length === 0) {
    return <p className="text-muted">There&apos;s nothing to pick for &ldquo;{mood.label}&rdquo; in TV series. Try films.</p>;
  }

  const pages = await Promise.all(
    Array.from({ length: POOL_PAGES }, (_, i) =>
      discoverTitles({
        kinds,
        region,
        services,
        sort: "popular",
        genre: { movie: mood.movie.length > 0 ? mood.movie : undefined, tv: mood.tv.length > 0 ? mood.tv : undefined },
        minRating: PICK_MIN_RATING,
        page: i + 1,
      }),
    ),
  );
  const seen = new Set<string>();
  const pool: MediaItem[] = pages
    .flatMap((page) => page.items)
    .filter((item) => item.backdropPath && !seen.has(item.key) && seen.add(item.key));

  if (pool.length === 0) {
    return <p className="text-muted">Nothing on your services fits &ldquo;{mood.label}&rdquo; right now. Try another mood.</p>;
  }
  return <Picker key={pickHref(state)} pool={pool} moodLabel={moodLabel} />;
}

function PickOptions({ state }: { state: PickState }) {
  return (
    <div className="flex flex-col gap-5">
      <ul aria-label="Moods" className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(200px,1fr))]">
        {MOODS.map((mood) => {
          const active = state.mood === mood.id;
          return (
            <li key={mood.id}>
              <Link
                href={pickHref(state, { mood: mood.id })}
                scroll={false}
                aria-current={active ? "true" : undefined}
                className={`relative flex h-full flex-col gap-1 rounded-2xl border p-4 transition-[border-color,background-color] duration-300 ${
                  active ? "border-accent bg-accent/15" : "border-line-strong bg-surface hover:border-fg/40"
                }`}
              >
                <span className="font-semibold">{mood.label}</span>
                <span className="text-[13px] text-muted">{mood.blurb}</span>
                <PendingOverlay className="rounded-2xl bg-surface" />
              </Link>
            </li>
          );
        })}
      </ul>
      <div role="group" aria-label="Type" className="flex flex-wrap gap-1 self-start rounded-full border border-line bg-bg p-1">
        {TYPES.map((type) => {
          const active = state.type === type.id;
          return (
            <Link
              key={type.id}
              href={pickHref(state, { type: type.id })}
              scroll={false}
              aria-current={active ? "true" : undefined}
              className={`relative flex min-h-10 items-center rounded-full px-4.5 font-medium transition-colors duration-300 ${
                active ? "bg-fg text-bg" : "text-muted hover:text-fg"
              }`}
            >
              {type.label}
              <PendingOverlay className={`rounded-full ${active ? "bg-fg text-bg" : "bg-bg text-fg"}`} />
            </Link>
          );
        })}
      </div>
    </div>
  );
}
