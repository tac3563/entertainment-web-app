import { MAX_PAGE, TYPES, type BrowseType } from "@/lib/browse";

// Search options live in the URL like Browse's, with the same `type`, `services` and `page`
// params, so a filtered search can be shared and the back button works.

export type SearchState = {
  q: string;
  type: BrowseType;
  /** TMDb provider ids: only titles included with one of these. Empty means any. */
  services: number[];
  /** How many pages of results to show, from "Load more". */
  page: number;
};

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function parseSearch(params: SearchParams): SearchState {
  const type = first(params.type);
  const page = Number(first(params.page));
  const services = (first(params.services) ?? "")
    .split(",")
    .filter((id) => /^\d{1,6}$/.test(id))
    .map(Number);

  return {
    q: first(params.q)?.trim() ?? "",
    type: TYPES.find((option) => option.id === type)?.id ?? "all",
    services: [...new Set(services)].sort((a, b) => a - b),
    page: Number.isInteger(page) && page > 1 ? Math.min(page, MAX_PAGE) : 1,
  };
}

/** A `/search` link for `state` with `changes` applied. Changing a filter goes back to page 1. */
export function searchHref(state: SearchState, changes: Partial<SearchState> = {}): string {
  const next = { ...state, page: 1, ...changes };
  const params = new URLSearchParams({ q: next.q });
  if (next.type !== "all") params.set("type", next.type);
  // Spelled out, so a shared link shows the sender's services rather than the recipient's.
  if (next.services.length > 0) params.set("services", next.services.join(","));
  if (next.page > 1) params.set("page", String(next.page));
  return `/search?${params.toString().replaceAll("%2C", ",")}`;
}
