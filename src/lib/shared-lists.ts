import type { MediaKind } from "@/types/media";

// Shared lists live entirely in the URL, so they need no account or database:
//   /list?l=Tom:movie-550,tv-1396
// Each `l` param is one person's list: an optional name, a colon, then title keys. Comparing lists
// (several `l` params) builds on the same format.

/** Titles per list. Keeps links a sensible length and caps the TMDb lookups one page makes. */
export const MAX_TITLES = 100;
/** Lists on one compare page. */
export const MAX_LISTS = 6;
const MAX_NAME = 30;

const KEY = /^(movie|tv)-(\d{1,10})$/;

export type ListTitle = { key: string; kind: MediaKind; id: number };
export type SharedList = { name: string | null; titles: ListTitle[] };

export function parseTitleKey(key: string): ListTitle | null {
  const match = KEY.exec(key);
  if (!match) return null;
  const kind: MediaKind = match[1] === "tv" ? "tv" : "movie";
  return { key, kind, id: Number(match[2]) };
}

/** One `l` value. Unreadable keys are dropped. Null when nothing readable is left. */
export function parseList(value: string): SharedList | null {
  const split = value.lastIndexOf(":");
  const rawName = split === -1 ? "" : value.slice(0, split);
  const rawKeys = split === -1 ? value : value.slice(split + 1);

  const seen = new Set<string>();
  const titles = rawKeys
    .split(",")
    .map(parseTitleKey)
    .filter((title) => title !== null)
    .filter((title) => !seen.has(title.key) && Boolean(seen.add(title.key)))
    .slice(0, MAX_TITLES);
  if (titles.length === 0) return null;

  const name = rawName.trim().slice(0, MAX_NAME);
  return { name: name || null, titles };
}

/** Every list in a page's search params. */
export function parseLists(value: string | string[] | undefined): SharedList[] {
  const values = Array.isArray(value) ? value : value ? [value] : [];
  return values
    .map(parseList)
    .filter((list) => list !== null)
    .slice(0, MAX_LISTS);
}

/** The `l` value for a list. */
export function encodeList(name: string | null, keys: string[]): string {
  const clean = (name ?? "").replaceAll(":", "").trim().slice(0, MAX_NAME);
  return `${clean}:${keys.slice(0, MAX_TITLES).join(",")}`;
}

/** A `/list` link for one or more lists. Commas and colons are left readable. */
export function listHref(lists: { name: string | null; keys: string[] }[]): string {
  const params = new URLSearchParams();
  for (const list of lists) params.append("l", encodeList(list.name, list.keys));
  return `/list?${params.toString().replaceAll("%2C", ",").replaceAll("%3A", ":")}`;
}

/** "Tom's list", or "A shared list" when there's no name. */
export function listTitle(name: string | null): string {
  if (!name) return "A shared list";
  return `${name}${name.endsWith("s") ? "'" : "'s"} list`;
}
