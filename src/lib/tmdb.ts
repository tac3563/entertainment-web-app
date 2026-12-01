import "server-only";
import { cacheLife } from "next/cache";
import { z } from "zod";
import { eraRange, type BrowseEra } from "@/lib/browse";
import {
  detailsSchema,
  genresSchema,
  multiPageSchema,
  pageSchema,
  personSchema,
  providerListSchema,
  regionsSchema,
  videosSchema,
  watchProvidersSchema,
  type TmdbCredit,
  type TmdbMultiResult,
  type TmdbProvider,
  type TmdbResult,
  type TmdbVideo,
  type TmdbVideos,
  type TmdbWatchRegion,
} from "@/lib/tmdb-schemas";
import type { CastMember, MediaItem, MediaKind, PersonDetails, PersonSummary, Provider, TitleDetails, Trailer, WatchOptions } from "@/types/media";

const BASE_URL = "https://api.themoviedb.org/3";

// English videos plus ones with no language set, which are often the official trailer.
const VIDEO_LANGUAGES = "en,null";

class TmdbNotFoundError extends Error {}

/**
 * Fetch a TMDb endpoint and check the response against `schema`, so everything past here is
 * typed from what actually arrived rather than what we hoped for.
 * Errors are thrown, not cached, so `error.tsx` shows them and the next request retries.
 */
async function tmdb<S extends z.ZodType>(path: string, schema: S, params: Record<string, string> = {}): Promise<z.output<S>> {
  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey) throw new Error("TMDB_API_KEY is not set. Add it to .env.local.");

  const url = new URL(`${BASE_URL}${path}`);
  url.searchParams.set("api_key", apiKey);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);

  const res = await fetch(url);
  if (res.status === 404) throw new TmdbNotFoundError(`TMDb ${path} not found`);
  if (!res.ok) throw new Error(`TMDb ${path} failed with ${res.status}`);

  const parsed = schema.safeParse(await res.json());
  if (!parsed.success) throw new Error(`TMDb ${path} sent an unexpected response:\n${z.prettifyError(parsed.error)}`);
  return parsed.data;
}

async function getGenres(): Promise<Record<string, string>> {
  "use cache";
  cacheLife("days");

  const [movie, tv] = await Promise.all([tmdb("/genre/movie/list", genresSchema), tmdb("/genre/tv/list", genresSchema)]);
  return Object.fromEntries([...movie.genres, ...tv.genres].map((g) => [String(g.id), g.name]));
}

function toMediaItem(r: TmdbResult, kind: MediaKind, genres: Record<string, string>): MediaItem {
  const genreId = r.genre_ids?.[0];
  return toItem(r, kind, genreId !== undefined ? (genres[String(genreId)] ?? null) : null);
}

function toItem(r: TmdbResult, kind: MediaKind, genre: string | null): MediaItem {
  const date = kind === "movie" ? r.release_date : r.first_air_date;
  const year = parseInt((date ?? "").slice(0, 4), 10);

  return {
    key: `${kind}-${r.id}`,
    id: r.id,
    kind,
    title: (kind === "movie" ? r.title : r.name) ?? "Untitled",
    year: Number.isNaN(year) ? null : year,
    rating: r.vote_average && (r.vote_count ?? 0) >= 20 ? r.vote_average.toFixed(1) : null,
    genre,
    overview: r.overview ?? "",
    backdropPath: r.backdrop_path ?? null,
  };
}

function isMediaKind(value: string | null | undefined): value is MediaKind {
  return value === "movie" || value === "tv";
}

/** Mixed lists (trending, search) include people. Keep films and series, typed by their own kind. */
function mixedToMediaItems(results: TmdbResult[], genres: Record<string, string>): MediaItem[] {
  return results.flatMap((r) => {
    const kind = r.media_type;
    return isMediaKind(kind) ? [toMediaItem(r, kind, genres)] : [];
  });
}

export async function getTrending(): Promise<MediaItem[]> {
  "use cache";
  cacheLife("hours");

  const [page, genres] = await Promise.all([tmdb("/trending/all/week", pageSchema), getGenres()]);
  return mixedToMediaItems(
    page.results.filter((r) => r.backdrop_path),
    genres,
  );
}

/** TMDb pages hold 20 results each. */
export async function getPopular(kind: MediaKind, pages = 2): Promise<MediaItem[]> {
  "use cache";
  cacheLife("hours");

  const [results, genres] = await Promise.all([
    Promise.all(
      Array.from({ length: pages }, (_, i) => tmdb(`/${kind}/popular`, pageSchema, { page: String(i + 1) })),
    ),
    getGenres(),
  ]);

  const seen = new Set<number>();
  return results
    .flatMap((p) => p.results)
    .filter((r) => !seen.has(r.id) && seen.add(r.id))
    .map((r) => toMediaItem(r, kind, genres));
}

export type SearchResults = {
  titles: MediaItem[];
  people: PersonSummary[];
  /** TMDb's best match is a person, e.g. a search for "nolan", so people should lead. */
  personFirst: boolean;
  /** How many pages TMDb has for this search. */
  pages: number;
};

function toPersonSummary(r: TmdbMultiResult): PersonSummary {
  return {
    id: r.id,
    name: r.name ?? "Unknown",
    profilePath: r.profile_path ?? null,
    department: r.known_for_department ?? null,
    knownFor: (r.known_for ?? [])
      .map((t) => t.title ?? t.name)
      .filter((title) => title !== null && title !== undefined)
      .slice(0, 3),
  };
}

/**
 * One page of films, series and people matching `query`, in TMDb's relevance order. A `type` of
 * movie or tv searches just those (TMDb's own endpoints, which find more than the mixed one), with
 * no people.
 */
export async function searchMedia(query: string, { type = "all", page = 1 }: { type?: MediaKind | "all"; page?: number } = {}): Promise<SearchResults> {
  "use cache";
  cacheLife("hours");

  const params = { query, include_adult: "false", page: String(page) };
  if (type !== "all") {
    const [result, genres] = await Promise.all([tmdb(`/search/${type}`, pageSchema, params), getGenres()]);
    return {
      titles: result.results.map((r) => toMediaItem(r, type, genres)),
      people: [],
      personFirst: false,
      pages: result.total_pages ?? 1,
    };
  }

  const [result, genres] = await Promise.all([tmdb("/search/multi", multiPageSchema, params), getGenres()]);
  return {
    titles: mixedToMediaItems(result.results, genres),
    people: result.results.filter((r) => r.media_type === "person").map(toPersonSummary),
    personFirst: result.results[0]?.media_type === "person",
    pages: result.total_pages ?? 1,
  };
}

/**
 * The titles a person is best known for: their own department's credits (acting for actors,
 * directing for directors), each title once, most voted on first.
 */
function bestKnownCredits(credits: { cast: TmdbCredit[]; crew: TmdbCredit[] }, department: string | null, genres: Record<string, string>) {
  const own = department === "Acting" || !department ? credits.cast : credits.crew.filter((c) => c.department === department);
  const pool = own.length > 0 ? own : [...credits.cast, ...credits.crew];
  const seen = new Set<string>();
  return [...pool]
    .filter((c) => isMediaKind(c.media_type))
    // Talk shows and award ceremonies list nearly everyone; a few episodes there isn't what they're known for.
    .filter((c) => !(c.media_type === "tv" && c.character?.match(/^(Self|Himself|Herself|Themselves)\b/)))
    .sort((a, b) => (b.vote_count ?? 0) - (a.vote_count ?? 0))
    .flatMap((c) => {
      const kind = c.media_type as MediaKind;
      const key = `${kind}-${c.id}`;
      if (seen.has(key)) return [];
      seen.add(key);
      return [toMediaItem(c, kind, genres)];
    })
    .slice(0, 24);
}

/** Who's popular on TMDb today, to prerender their pages. */
export async function getPopularPeople(): Promise<PersonSummary[]> {
  "use cache";
  cacheLife("days");

  const page = await tmdb("/person/popular", multiPageSchema);
  return page.results.map(toPersonSummary);
}

/** A person's details and best-known titles. Null if TMDb has no such person. */
export async function getPerson(id: number): Promise<PersonDetails | null> {
  "use cache";
  cacheLife("days");

  let r: z.output<typeof personSchema>;
  try {
    r = await tmdb(`/person/${id}`, personSchema, { append_to_response: "combined_credits" });
  } catch (error) {
    if (error instanceof TmdbNotFoundError) return null;
    throw error;
  }
  const genres = await getGenres();
  const department = r.known_for_department ?? null;
  const credits = bestKnownCredits(r.combined_credits ?? { cast: [], crew: [] }, department, genres);

  return {
    id: r.id,
    name: r.name,
    profilePath: r.profile_path ?? null,
    department,
    knownFor: credits.slice(0, 3).map((c) => c.title),
    biography: r.biography ?? "",
    born: r.birthday ?? null,
    died: r.deathday ?? null,
    birthplace: r.place_of_birth ?? null,
    credits,
  };
}

function toProviders(list: TmdbProvider[] | undefined, note?: Provider["note"]): Provider[] {
  return [...(list ?? [])]
    .sort((a, b) => a.display_priority - b.display_priority)
    .map((p) => ({ id: p.provider_id, name: p.provider_name, logoPath: p.logo_path ?? null, ...(note && { note }) }));
}

function toWatchOptions(region: TmdbWatchRegion): WatchOptions {
  // A service can appear under several of these (e.g. Netflix with and without ads): keep the first.
  const seen = new Set<number>();
  const stream = [
    ...toProviders(region.flatrate),
    ...toProviders(region.free, "Free"),
    ...toProviders(region.ads, "With ads"),
  ].filter((p) => !seen.has(p.id) && seen.add(p.id));

  return { link: region.link, stream, rent: toProviders(region.rent), buy: toProviders(region.buy) };
}

/** A movie or TV series with its where-to-watch options for every country. Null if TMDb has no such title. */
export async function getTitle(kind: MediaKind, id: number): Promise<TitleDetails | null> {
  "use cache";
  cacheLife("days");

  let r: z.output<typeof detailsSchema>;
  try {
    r = await tmdb(`/${kind}/${id}`, detailsSchema, {
      append_to_response: [
        "watch/providers",
        "videos",
        "recommendations",
        kind === "movie" ? "release_dates" : "content_ratings",
        kind === "movie" ? "credits" : "aggregate_credits",
      ].join(","),
      include_video_language: VIDEO_LANGUAGES,
    });
  } catch (error) {
    if (error instanceof TmdbNotFoundError) return null;
    throw error;
  }

  const genres = (r.genres ?? []).map((g) => g.name);
  const allGenres = await getGenres();
  const watch = Object.entries(r["watch/providers"]?.results ?? {})
    .map(([country, region]) => [country, toWatchOptions(region)] as const)
    .filter(([, options]) => options.stream.length + options.rent.length + options.buy.length > 0);

  return {
    ...toItem(r, kind, genres[0] ?? null),
    tagline: r.tagline || null,
    genres,
    runtimeMinutes: kind === "movie" && r.runtime ? r.runtime : null,
    seasons: kind === "tv" && r.number_of_seasons ? r.number_of_seasons : null,
    episodes: kind === "tv" && r.number_of_episodes ? r.number_of_episodes : null,
    run: kind === "tv" ? seriesRun(r.type, r.status) : null,
    certifications: kind === "movie" ? movieCertifications(r.release_dates) : tvCertifications(r.content_ratings),
    voteCount: r.vote_count ?? 0,
    cast: toCast(r),
    // Recommendations are the same kind (TMDb doesn't cross from films to series here).
    similar: (r.recommendations?.results ?? []).filter((s) => s.backdrop_path).slice(0, 12).map((s) => toMediaItem(s, kind, allGenres)),
    watch: Object.fromEntries(watch),
    trailer: pickTrailer(r.videos),
  };
}

/** Top-billed cast, up to 15. A series' character is their most recent role. */
function toCast(r: Details): CastMember[] {
  const cast = r.aggregate_credits?.cast ?? r.credits?.cast ?? [];
  return [...cast]
    .sort((a, b) => a.order - b.order)
    .slice(0, 15)
    .map((c) => ({
      id: c.id,
      name: c.name,
      character: c.character || c.roles?.find((role) => role.character)?.character || null,
      profilePath: c.profile_path ?? null,
    }));
}

function seriesRun(type: string | null | undefined, status: string | null | undefined): TitleDetails["run"] {
  if (type === "Miniseries") return "limited";
  if (status === "Returning Series" || status === "In Production" || status === "Planned") return "returning";
  if (status === "Ended" || status === "Canceled") return "ended";
  return null;
}

type Details = z.output<typeof detailsSchema>;

/** One age rating per country, preferring the cinema release's (type 3) over others. */
function movieCertifications(releases: Details["release_dates"]): Record<string, string> {
  const entries = (releases?.results ?? []).flatMap((country) => {
    const rated = country.release_dates.filter((d) => d.certification.trim());
    const best = rated.find((d) => d.type === 3) ?? rated[0];
    return best ? [[country.iso_3166_1, best.certification.trim()] as const] : [];
  });
  return Object.fromEntries(entries);
}

function tvCertifications(ratings: Details["content_ratings"]): Record<string, string> {
  return Object.fromEntries((ratings?.results ?? []).filter((r) => r.rating.trim()).map((r) => [r.iso_3166_1, r.rating.trim()]));
}

function isTrailerType(type: string): type is Trailer["type"] {
  return type === "Trailer" || type === "Teaser";
}

// Re-cuts that TMDb still files as trailers, often marked official. Rank them below the original ones.
const RECUT = /\b(fan|anniversary|re-?release|recap|reaction|4k|remaster)/i;

/**
 * The best YouTube trailer, or null. Trailers beat teasers, original cuts beat re-cuts, official
 * beats unofficial, English beats no language, and newer beats older (a final trailer over the first).
 */
function pickTrailer(videos: TmdbVideos | null | undefined): Trailer | null {
  const candidates = (videos?.results ?? []).filter((v) => v.site === "YouTube" && isTrailerType(v.type));
  const score = (v: TmdbVideo) =>
    (v.type === "Trailer" ? 8 : 0) + (RECUT.test(v.name) ? 0 : 4) + (v.official ? 2 : 0) + (v.iso_639_1 === "en" ? 1 : 0);
  const best = candidates.sort((a, b) => score(b) - score(a) || b.published_at.localeCompare(a.published_at))[0];
  return best && isTrailerType(best.type) ? { key: best.key, name: best.name, type: best.type } : null;
}

/** Just the trailer, for places that don't need the full title (e.g. the home hero). */
export async function getTrailer(kind: MediaKind, id: number): Promise<Trailer | null> {
  "use cache";
  cacheLife("days");

  try {
    return pickTrailer(await tmdb(`/${kind}/${id}/videos`, videosSchema, { include_video_language: VIDEO_LANGUAGES }));
  } catch (error) {
    // A missing trailer shouldn't break the page that shows it.
    if (error instanceof TmdbNotFoundError) return null;
    throw error;
  }
}

// Add-on channels sold through another service (e.g. "MGM Plus Amazon Channel"). They'd crowd the
// picker, and the main service already covers what most people are looking for.
const ADD_ON_CHANNEL = /\b(amazon|apple tv|roku premium) channels?$/i;
// Rent-and-buy stores and JustWatch's own channels. TMDb lists them as services, but they never
// match "included with a subscription", which is all browse shows.
const STORE =
  /(\bstore$|^(amazon video|rakuten tv|google play movies|youtube|fandango at home|vudu|chili|microsoft store)$|^justwatch\b)/i;

/** Streaming services available in `region`, most popular there first. */
export async function getServices(region: string): Promise<Provider[]> {
  "use cache";
  cacheLife("days");

  const [movie, tv] = await Promise.all([
    tmdb("/watch/providers/movie", providerListSchema, { watch_region: region }),
    tmdb("/watch/providers/tv", providerListSchema, { watch_region: region }),
  ]);

  const byId = new Map<number, TmdbProvider & { rank: number }>();
  for (const p of [...movie.results, ...tv.results]) {
    if (ADD_ON_CHANNEL.test(p.provider_name) || STORE.test(p.provider_name)) continue;
    const rank = p.display_priorities?.[region] ?? p.display_priority;
    const seen = byId.get(p.provider_id);
    if (!seen || rank < seen.rank) byId.set(p.provider_id, { ...p, rank });
  }

  return [...byId.values()]
    .sort((a, b) => a.rank - b.rank)
    .map((p) => ({ id: p.provider_id, name: p.provider_name, logoPath: p.logo_path ?? null }));
}

export type DiscoverSort = "popular" | "newest" | "top";

export type DiscoverOptions = {
  kinds: MediaKind[];
  region: string;
  /** TMDb provider ids, matched with OR. Empty means any service. */
  services: number[];
  sort: DiscoverSort;
  /** TMDb genre ids per kind, matched with OR. TMDb uses different ids for movies and TV. */
  genre?: Partial<Record<MediaKind, number | readonly number[]>>;
  /** Movies only, in minutes. */
  maxRuntime?: number;
  era?: BrowseEra;
  /** TMDb audience score out of 10. */
  minRating?: number;
  page?: number;
};

export type DiscoverResult = {
  items: MediaItem[];
  total: number;
  /** The most pages any of the kinds has. */
  pages: number;
};

/** Raise the vote-count floor to at least `n`, without lowering one another filter set. */
function minVotes(params: Record<string, string>, n: number) {
  params["vote_count.gte"] = String(Math.max(n, Number(params["vote_count.gte"] ?? 0)));
}

function discoverParams(kind: MediaKind, options: DiscoverOptions, today: string) {
  const { region, services, sort, genre, maxRuntime, era, minRating, page = 1 } = options;
  const date = kind === "movie" ? "primary_release_date" : "first_air_date";
  const params: Record<string, string> = {
    include_adult: "false",
    page: String(page),
    watch_region: region,
    // Included with a subscription, free, or free with ads. Never rent or buy only.
    with_watch_monetization_types: "flatrate|free|ads",
  };
  if (services.length > 0) params.with_watch_providers = services.join("|");
  const genreIds = genre?.[kind];
  if (genreIds !== undefined) params.with_genres = [genreIds].flat().join("|");
  if (maxRuntime && kind === "movie") params["with_runtime.lte"] = String(maxRuntime);
  if (era) {
    const { from, to } = eraRange(era, today);
    if (from) params[`${date}.gte`] = from;
    if (to) params[`${date}.lte`] = to;
  }
  if (minRating) {
    params["vote_average.gte"] = String(minRating);
    // A 9.0 from four votes isn't a rating yet.
    minVotes(params, 50);
  }

  if (sort === "popular") params.sort_by = "popularity.desc";
  if (sort === "newest") {
    params.sort_by = `${date}.desc`;
    // Unreleased titles otherwise come first. An era that ends earlier keeps its own end date.
    if (!params[`${date}.lte`] || params[`${date}.lte`] > today) params[`${date}.lte`] = today;
    // Skip brand-new titles nobody has rated, which are mostly placeholders.
    minVotes(params, 10);
  }
  if (sort === "top") {
    params.sort_by = "vote_average.desc";
    // Without a floor, titles with three 10/10 votes top the list.
    minVotes(params, kind === "movie" ? 1000 : 500);
  }
  return params;
}

function sortValue(r: TmdbResult, kind: MediaKind, sort: DiscoverSort): number | string {
  if (sort === "top") return r.vote_average ?? 0;
  if (sort === "newest") return (kind === "movie" ? r.release_date : r.first_air_date) ?? "";
  return r.popularity ?? 0;
}

/** Titles streaming in a country, optionally on given services. With both kinds, they're merged in sort order. */
export async function discoverTitles(options: DiscoverOptions): Promise<DiscoverResult> {
  "use cache";
  cacheLife("hours");

  const today = new Date().toISOString().slice(0, 10);
  const [pages, genres] = await Promise.all([
    Promise.all(
      options.kinds.map(async (kind) => ({
        kind,
        page: await tmdb(`/discover/${kind}`, pageSchema, discoverParams(kind, options, today)),
      })),
    ),
    getGenres(),
  ]);

  const merged = pages.flatMap(({ kind, page }) => page.results.map((r) => ({ r, kind })));
  if (pages.length > 1) {
    merged.sort((a, b) => {
      const x = sortValue(a.r, a.kind, options.sort);
      const y = sortValue(b.r, b.kind, options.sort);
      return x < y ? 1 : x > y ? -1 : 0;
    });
  }

  return {
    items: merged.map(({ r, kind }) => toMediaItem(r, kind, genres)),
    total: pages.reduce((sum, { page }) => sum + (page.total_results ?? 0), 0),
    pages: Math.max(0, ...pages.map(({ page }) => page.total_pages ?? 0)),
  };
}

/** ISO codes of every country TMDb has where-to-watch data for. */
export async function getWatchRegions(): Promise<string[]> {
  "use cache";
  cacheLife("days");

  const { results } = await tmdb("/watch/providers/regions", regionsSchema);
  return results.map((r) => r.iso_3166_1);
}

/**
 * Ids of the services a title is included with (subscription, free or with ads) in `region`.
 * A small request of its own, so a grid of cards doesn't fetch full details for each.
 */
export async function getStreamingIds(kind: MediaKind, id: number, region: string): Promise<number[]> {
  "use cache";
  cacheLife("days");

  try {
    const { results } = await tmdb(`/${kind}/${id}/watch/providers`, watchProvidersSchema);
    const options = results[region];
    return options ? toWatchOptions(options).stream.map((p) => p.id) : [];
  } catch (error) {
    // A badge is a nice-to-have: a missing title or a TMDb hiccup just means no badge.
    if (error instanceof TmdbNotFoundError) return [];
    throw error;
  }
}

/** The basics of one title, for lists built from keys (shared lists). Null if TMDb has no such title. */
export async function getMediaItem(kind: MediaKind, id: number): Promise<MediaItem | null> {
  "use cache";
  cacheLife("days");

  try {
    const r = await tmdb(`/${kind}/${id}`, detailsSchema);
    return toItem(r, kind, r.genres?.[0]?.name ?? null);
  } catch (error) {
    if (error instanceof TmdbNotFoundError) return null;
    throw error;
  }
}
