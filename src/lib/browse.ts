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

export type BrowseType = (typeof TYPES)[number]["id"];
export type BrowseSort = (typeof SORTS)[number]["id"];

export type BrowseState = {
  type: BrowseType;
  sort: BrowseSort;
  /** TMDb provider ids. Empty means any service. */
  services: number[];
  /** Only set when the visitor picked a country, so links don't pin a detected one. */
  region: string | null;
};

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function oneOf<T extends string>(options: readonly { id: T }[], value: string | undefined, fallback: T): T {
  return options.find((option) => option.id === value)?.id ?? fallback;
}

export function parseBrowse(params: SearchParams): BrowseState {
  const services = (first(params.services) ?? "")
    .split(",")
    .filter((id) => /^\d{1,6}$/.test(id))
    .map(Number);

  return {
    type: oneOf(TYPES, first(params.type), "all"),
    sort: oneOf(SORTS, first(params.sort), "popular"),
    services: [...new Set(services)].sort((a, b) => a - b),
    region: first(params.region) ?? null,
  };
}

/** A `/browse` link for `state` with `changes` applied. */
export function browseHref(state: BrowseState, changes: Partial<BrowseState> = {}): string {
  const next = { ...state, ...changes };
  const params = new URLSearchParams();
  if (next.type !== "all") params.set("type", next.type);
  if (next.sort !== "popular") params.set("sort", next.sort);
  if (next.services.length > 0) params.set("services", [...next.services].sort((a, b) => a - b).join(","));
  if (next.region) params.set("region", next.region);
  // Commas are safe in a query string; leave them readable (`services=8,337`, not `8%2C337`).
  const query = params.toString().replaceAll("%2C", ",");
  return query ? `/browse?${query}` : "/browse";
}

export function toggleService(state: BrowseState, id: number): number[] {
  return state.services.includes(id) ? state.services.filter((s) => s !== id) : [...state.services, id];
}

export function browseKinds(type: BrowseType): MediaKind[] {
  return type === "all" ? ["movie", "tv"] : [type];
}
