import "server-only";
import { cacheLife } from "next/cache";
import type { MediaItem, MediaKind, Provider, TitleDetails, WatchOptions } from "@/types/media";

const BASE_URL = "https://api.themoviedb.org/3";

type TmdbResult = {
  id: number;
  media_type?: string;
  title?: string;
  name?: string;
  release_date?: string;
  first_air_date?: string;
  backdrop_path: string | null;
  overview?: string;
  vote_average?: number;
  vote_count?: number;
  genre_ids?: number[];
};

type Page = { results: TmdbResult[] };

type TmdbProvider = {
  provider_id: number;
  provider_name: string;
  logo_path: string | null;
  display_priority: number;
};

type TmdbWatchRegion = {
  link: string;
  flatrate?: TmdbProvider[];
  free?: TmdbProvider[];
  ads?: TmdbProvider[];
  rent?: TmdbProvider[];
  buy?: TmdbProvider[];
};

type TmdbDetails = TmdbResult & {
  genres?: { id: number; name: string }[];
  tagline?: string;
  runtime?: number | null;
  number_of_seasons?: number;
  "watch/providers"?: { results?: Record<string, TmdbWatchRegion> };
};

class TmdbNotFoundError extends Error {}

// Errors are thrown, not cached, so `error.tsx` shows them and the next request retries.
async function tmdb<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey) throw new Error("TMDB_API_KEY is not set. Add it to .env.local.");

  const url = new URL(`${BASE_URL}${path}`);
  url.searchParams.set("api_key", apiKey);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);

  const res = await fetch(url);
  if (res.status === 404) throw new TmdbNotFoundError(`TMDb ${path} not found`);
  if (!res.ok) throw new Error(`TMDb ${path} failed with ${res.status}`);
  return res.json();
}

async function getGenres(): Promise<Record<string, string>> {
  "use cache";
  cacheLife("days");

  type Genres = { genres: { id: number; name: string }[] };
  const [movie, tv] = await Promise.all([
    tmdb<Genres>("/genre/movie/list"),
    tmdb<Genres>("/genre/tv/list"),
  ]);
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
    backdropPath: r.backdrop_path,
  };
}

function isMediaKind(value: string | undefined): value is MediaKind {
  return value === "movie" || value === "tv";
}

export async function getTrending(): Promise<MediaItem[]> {
  "use cache";
  cacheLife("hours");

  const [page, genres] = await Promise.all([tmdb<Page>("/trending/all/week"), getGenres()]);
  return page.results
    .filter((r) => isMediaKind(r.media_type) && r.backdrop_path)
    .map((r) => toMediaItem(r, r.media_type as MediaKind, genres));
}

/** TMDb pages hold 20 results each. */
export async function getPopular(kind: MediaKind, pages = 2): Promise<MediaItem[]> {
  "use cache";
  cacheLife("hours");

  const [results, genres] = await Promise.all([
    Promise.all(
      Array.from({ length: pages }, (_, i) => tmdb<Page>(`/${kind}/popular`, { page: String(i + 1) })),
    ),
    getGenres(),
  ]);

  const seen = new Set<number>();
  return results
    .flatMap((p) => p.results)
    .filter((r) => !seen.has(r.id) && seen.add(r.id))
    .map((r) => toMediaItem(r, kind, genres));
}

export async function searchMedia(query: string): Promise<MediaItem[]> {
  "use cache";
  cacheLife("hours");

  const [page, genres] = await Promise.all([
    tmdb<Page>("/search/multi", { query, include_adult: "false" }),
    getGenres(),
  ]);
  return page.results
    .filter((r) => isMediaKind(r.media_type))
    .map((r) => toMediaItem(r, r.media_type as MediaKind, genres));
}

function toProviders(list: TmdbProvider[] | undefined, note?: Provider["note"]): Provider[] {
  return [...(list ?? [])]
    .sort((a, b) => a.display_priority - b.display_priority)
    .map((p) => ({ id: p.provider_id, name: p.provider_name, logoPath: p.logo_path, ...(note && { note }) }));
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

  let r: TmdbDetails;
  try {
    r = await tmdb<TmdbDetails>(`/${kind}/${id}`, { append_to_response: "watch/providers" });
  } catch (error) {
    if (error instanceof TmdbNotFoundError) return null;
    throw error;
  }

  const genres = (r.genres ?? []).map((g) => g.name);
  const watch = Object.entries(r["watch/providers"]?.results ?? {})
    .map(([country, region]) => [country, toWatchOptions(region)] as const)
    .filter(([, options]) => options.stream.length + options.rent.length + options.buy.length > 0);

  return {
    ...toItem(r, kind, genres[0] ?? null),
    tagline: r.tagline || null,
    genres,
    runtimeMinutes: kind === "movie" && r.runtime ? r.runtime : null,
    seasons: kind === "tv" && r.number_of_seasons ? r.number_of_seasons : null,
    watch: Object.fromEntries(watch),
  };
}
