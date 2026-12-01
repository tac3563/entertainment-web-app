export type MediaKind = "movie" | "tv";

export type MediaItem = {
  /** Unique across movies and TV, e.g. `movie-123` or `tv-123`. TMDb ids overlap between the two. */
  key: string;
  id: number;
  kind: MediaKind;
  title: string;
  year: number | null;
  /** TMDb audience score out of 10, one decimal, e.g. `"7.8"`. Null when there are too few votes. */
  rating: string | null;
  /** First listed genre, e.g. `"Sci-Fi & Fantasy"`. */
  genre: string | null;
  overview: string;
  /** TMDb image path, e.g. `/abc.jpg`. Sized by `TmdbImage`. */
  backdropPath: string | null;
};

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

/**
 * Whether `value` is a well-formed `MediaItem`. For data from outside the app's own code, such as
 * a watchlist read back from localStorage, which could be from an older version or edited by hand.
 */
export function isMediaItem(value: unknown): value is MediaItem {
  if (typeof value !== "object" || value === null) return false;
  const v: Record<string, unknown> = { ...value };
  return (
    (v.kind === "movie" || v.kind === "tv") &&
    typeof v.id === "number" &&
    v.key === `${v.kind}-${v.id}` &&
    typeof v.title === "string" &&
    (v.year === null || typeof v.year === "number") &&
    isNullableString(v.rating) &&
    isNullableString(v.genre) &&
    typeof v.overview === "string" &&
    isNullableString(v.backdropPath)
  );
}

/** A person in search results: who they are and what they're best known for. */
export type PersonSummary = {
  id: number;
  name: string;
  /** TMDb image path for a portrait photo. Sized by `TmdbProfile`. */
  profilePath: string | null;
  /** What they're known for, e.g. `"Acting"` or `"Directing"`. */
  department: string | null;
  /** Up to three titles, e.g. `["Fight Club", "Se7en"]`. */
  knownFor: string[];
};

export type PersonDetails = PersonSummary & {
  biography: string;
  /** ISO dates, e.g. `"1963-12-18"`. */
  born: string | null;
  died: string | null;
  birthplace: string | null;
  /** Their best-known films and series, most voted on first. */
  credits: MediaItem[];
};

export function personHref(person: Pick<PersonSummary, "id">) {
  return `/person/${person.id}`;
}

export function kindLabel(kind: MediaKind) {
  return kind === "tv" ? "TV series" : "Movie";
}

export function titleHref(item: Pick<MediaItem, "kind" | "id">) {
  return `/${item.kind}/${item.id}`;
}

export type Provider = {
  id: number;
  name: string;
  /** TMDb image path for the provider's square logo. */
  logoPath: string | null;
  /** Set for streaming that isn't part of a subscription. */
  note?: "Free" | "With ads";
};

/** Where a title is available in one country. Providers are in TMDb's display order. */
export type WatchOptions = {
  /** TMDb's watch page for this title and country, which links out to each service. */
  link: string;
  stream: Provider[];
  rent: Provider[];
  buy: Provider[];
};

/** A YouTube video from TMDb. */
export type Trailer = {
  /** YouTube video id. */
  key: string;
  name: string;
  type: "Trailer" | "Teaser";
};

/** Someone in a film or series, and who they play. */
export type CastMember = {
  id: number;
  name: string;
  character: string | null;
  profilePath: string | null;
};

export type TitleDetails = MediaItem & {
  tagline: string | null;
  genres: string[];
  /** Movies only. */
  runtimeMinutes: number | null;
  /** TV only. */
  seasons: number | null;
  /** TV only. */
  episodes: number | null;
  /** TV only: a limited series, one still being made, or one that's finished. */
  run: "limited" | "returning" | "ended" | null;
  /** Age ratings keyed by ISO 3166-1 country code, e.g. `{ GB: "15", US: "R" }`. */
  certifications: Record<string, string>;
  /** How many TMDb votes `rating` is based on. */
  voteCount: number;
  /** The main cast, top billing first. */
  cast: CastMember[];
  /** What TMDb recommends to people who liked this. */
  similar: MediaItem[];
  /** Keyed by ISO 3166-1 country code, e.g. `GB`. Countries with no options are left out. */
  watch: Record<string, WatchOptions>;
  trailer: Trailer | null;
};

/** Just the `MediaItem` fields, e.g. to save a title to the watchlist without its full details. */
export function toMediaItem(details: TitleDetails): MediaItem {
  const { key, id, kind, title, year, rating, genre, overview, backdropPath } = details;
  return { key, id, kind, title, year, rating, genre, overview, backdropPath };
}
