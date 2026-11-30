import type { MediaKind } from "@/types/media";

// Browse filters live in the URL, so any view can be shared and the back button works.
// Defaults are left out of the URL to keep links short: `/browse` is "everything, most popular".

export const TYPES = [
  { id: "all", label: "Movies & TV" },
  { id: "movie", label: "Movies" },
  { id: "tv", label: "TV series" },
] as const;

export const SORTS = [
  { id: "popular", label: "Popular" },
  { id: "newest", label: "Newest" },
  { id: "top", label: "Top rated" },
] as const;

/**
 * TMDb has separate genre lists for movies and TV (e.g. TV has "Sci-Fi & Fantasy" where movies have
 * both). This maps one browse genre to each list's id. A missing id means that kind has no match,
 * so that kind is left out while the genre is picked.
 */
export const GENRES = [
  { id: "action", label: "Action", movie: 28, tv: 10759 },
  { id: "animation", label: "Animation", movie: 16, tv: 16 },
  { id: "comedy", label: "Comedy", movie: 35, tv: 35 },
  { id: "crime", label: "Crime", movie: 80, tv: 80 },
  { id: "documentary", label: "Documentary", movie: 99, tv: 99 },
  { id: "drama", label: "Drama", movie: 18, tv: 18 },
  { id: "family", label: "Family", movie: 10751, tv: 10751 },
  { id: "kids", label: "Kids", tv: 10762 },
  { id: "fantasy", label: "Fantasy", movie: 14, tv: 10765 },
  { id: "sci-fi", label: "Sci-fi", movie: 878, tv: 10765 },
  { id: "horror", label: "Horror", movie: 27 },
  { id: "mystery", label: "Mystery", movie: 9648, tv: 9648 },
  { id: "thriller", label: "Thriller", movie: 53 },
  { id: "romance", label: "Romance", movie: 10749 },
  { id: "reality", label: "Reality", tv: 10764 },
  { id: "history", label: "History", movie: 36 },
  { id: "war", label: "War", movie: 10752, tv: 10768 },
  { id: "western", label: "Western", movie: 37, tv: 37 },
] as const satisfies readonly ({ id: string; label: string } & Partial<Record<MediaKind, number>>)[];

/** Movies only: TV runtimes are per episode, which isn't what "time available" means. */
export const LENGTHS = [
  { id: "90", label: "Under 90 min", minutes: 90 },
  { id: "120", label: "Under 2 hours", minutes: 120 },
] as const;

export const ERAS = [
  { id: "recent", label: "Last 3 years" },
  { id: "2010s", label: "2010s" },
  { id: "2000s", label: "2000s" },
  { id: "1990s", label: "1990s" },
  { id: "classic", label: "Before 1990" },
] as const;

export const RATINGS = [
  { id: "6", label: "6+", min: 6 },
  { id: "7", label: "7+", min: 7 },
  { id: "8", label: "8+", min: 8 },
] as const;

/** "Load more" stops here: 10 pages is 200–400 titles, past which filters beat scrolling. */
export const MAX_PAGE = 10;

export type BrowseType = (typeof TYPES)[number]["id"];
export type BrowseSort = (typeof SORTS)[number]["id"];
export type BrowseGenre = (typeof GENRES)[number]["id"];
export type BrowseLength = (typeof LENGTHS)[number]["id"];
export type BrowseEra = (typeof ERAS)[number]["id"];
export type BrowseRating = (typeof RATINGS)[number]["id"];

export type BrowseState = {
  type: BrowseType;
  sort: BrowseSort;
  /** TMDb provider ids. Empty means any service. */
  services: number[];
  /**
   * The visitor's saved services, used when the URL doesn't say. Not written to the URL itself:
   * it only decides whether "any service" needs spelling out (`services=any`).
   */
  myServices: number[];
  /** Only set when the visitor picked a country, so links don't pin a detected one. */
  region: string | null;
  genre: BrowseGenre | null;
  length: BrowseLength | null;
  era: BrowseEra | null;
  rating: BrowseRating | null;
  /** How many pages of results to show, from "Load more". */
  page: number;
};

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function oneOf<T extends string>(options: readonly { id: T }[], value: string | undefined): T | null {
  return options.find((option) => option.id === value)?.id ?? null;
}

/** `myServices` fills in when the URL has no `services`, so Browse opens on what you can watch. */
export function parseBrowse(params: SearchParams, myServices: number[] = []): BrowseState {
  const raw = first(params.services);
  const services =
    raw === undefined
      ? myServices
      : raw
          .split(",")
          .filter((id) => /^\d{1,6}$/.test(id))
          .map(Number);
  const page = Number(first(params.page));

  return {
    type: oneOf(TYPES, first(params.type)) ?? "all",
    sort: oneOf(SORTS, first(params.sort)) ?? "popular",
    services: [...new Set(services)].sort((a, b) => a - b),
    myServices,
    region: first(params.region) ?? null,
    genre: oneOf(GENRES, first(params.genre)),
    length: oneOf(LENGTHS, first(params.length)),
    era: oneOf(ERAS, first(params.era)),
    rating: oneOf(RATINGS, first(params.rating)),
    page: Number.isInteger(page) && page > 1 ? Math.min(page, MAX_PAGE) : 1,
  };
}

/**
 * A `/browse` link for `state` with `changes` applied. Changing a filter goes back to page 1,
 * since the extra pages belonged to the old results.
 */
export function browseHref(state: BrowseState, changes: Partial<BrowseState> = {}): string {
  const next = { ...state, page: 1, ...changes };
  const params = new URLSearchParams();
  if (next.type !== "all") params.set("type", next.type);
  if (next.sort !== "popular") params.set("sort", next.sort);
  // Always spelled out, so a shared link shows the sender's services rather than the recipient's.
  if (next.services.length > 0) params.set("services", [...next.services].sort((a, b) => a - b).join(","));
  else if (next.myServices.length > 0) params.set("services", "any");
  if (next.genre) params.set("genre", next.genre);
  if (next.length) params.set("length", next.length);
  if (next.era) params.set("era", next.era);
  if (next.rating) params.set("rating", next.rating);
  if (next.region) params.set("region", next.region);
  if (next.page > 1) params.set("page", String(next.page));
  // Commas are safe in a query string; leave them readable (`services=8,337`, not `8%2C337`).
  const query = params.toString().replaceAll("%2C", ",");
  return query ? `/browse?${query}` : "/browse";
}

export function toggleService(state: BrowseState, id: number): number[] {
  return state.services.includes(id) ? state.services.filter((s) => s !== id) : [...state.services, id];
}

/** The kinds to fetch: both for "all", minus any kind the picked genre doesn't exist for. */
export function browseKinds(state: Pick<BrowseState, "type" | "genre">): MediaKind[] {
  const kinds: MediaKind[] = state.type === "all" ? ["movie", "tv"] : [state.type];
  const genre = GENRES.find((g) => g.id === state.genre);
  return genre ? kinds.filter((kind) => kind in genre) : kinds;
}

/** Genres that exist for the chosen type. */
export function genresFor(type: BrowseType) {
  return type === "all" ? GENRES : GENRES.filter((genre) => type in genre);
}

/** Release date range for an era, as `YYYY-MM-DD`. `today` keeps "recent" correct inside a cache. */
export function eraRange(era: BrowseEra, today: string): { from?: string; to?: string } {
  const year = Number(today.slice(0, 4));
  switch (era) {
    case "recent":
      return { from: `${year - 2}-01-01` };
    case "2010s":
      return { from: "2010-01-01", to: "2019-12-31" };
    case "2000s":
      return { from: "2000-01-01", to: "2009-12-31" };
    case "1990s":
      return { from: "1990-01-01", to: "1999-12-31" };
    case "classic":
      return { to: "1989-12-31" };
  }
}

export function activeExtras(state: BrowseState): number {
  return [state.type !== "tv" && state.length, state.era, state.rating].filter(Boolean).length;
}
