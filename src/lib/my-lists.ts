import { isMediaItem, type MediaItem } from "@/types/media";

// Everything saved in this browser: named lists of titles (e.g. "My list", "With Sam", "Family")
// and a history of every title ever saved. Plain data and pure functions, so the storage hook
// stays small and this can move to the server once accounts arrive.

export type MyList = {
  id: string;
  name: string;
  /** Title keys, oldest saved first. */
  keys: string[];
};

export type Library = {
  /** Always at least one. The first is the default, and can't be deleted. */
  lists: MyList[];
  /**
   * The list you're using: My cue shows it, the nav counts it, and one-tap saves go to (and come off)
   * it. Always one of `lists`.
   */
  activeListId: string;
  /** Every title on at least one list, by key. Stored once, however many lists it's on. */
  items: Record<string, MediaItem>;
  /** When each title was first saved (ms), kept after it's removed. Lets "Pick something for me" skip it. */
  everSaved: Record<string, number>;
  /** Titles you've said "Not for me" to (ms), so picks never offer them again. */
  notForMe: Record<string, number>;
  /** Titles you've watched, whether or not they're on a list, with your rating out of 5 if you gave one. */
  watched: Record<string, Watched>;
};

export type Watched = { at: number; rating: number | null };

export const MAX_RATING = 5;

export const MAX_LISTS = 20;
export const MAX_LIST_NAME = 40;
export const DEFAULT_LIST_NAME = "My list";
const DEFAULT_LIST_ID = "default";

export function emptyLibrary(): Library {
  return { lists: [{ id: DEFAULT_LIST_ID, name: DEFAULT_LIST_NAME, keys: [] }], activeListId: DEFAULT_LIST_ID, items: {}, everSaved: {}, notForMe: {}, watched: {} };
}

export function cleanListName(value: string): string {
  return value.trim().replace(/\s+/g, " ").slice(0, MAX_LIST_NAME);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Read a stored library, keeping whatever is still valid. One bad entry (a hand edit, an older
 * version) never costs the rest, and every key on a list has its title in `items`.
 */
export function parseLibrary(raw: string | null): Library | null {
  if (!raw) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(value) || !Array.isArray(value.lists)) return null;

  const items: Record<string, MediaItem> = {};
  for (const item of Object.values(isRecord(value.items) ? value.items : {})) {
    if (isMediaItem(item)) items[item.key] = item;
  }

  const seenIds = new Set<string>();
  const lists: MyList[] = [];
  for (const list of value.lists) {
    if (!isRecord(list) || typeof list.id !== "string" || typeof list.name !== "string" || !Array.isArray(list.keys)) continue;
    if (seenIds.has(list.id)) continue;
    seenIds.add(list.id);
    const keys = [...new Set(list.keys.filter((key): key is string => typeof key === "string" && key in items))];
    lists.push({ id: list.id, name: cleanListName(list.name) || DEFAULT_LIST_NAME, keys });
  }
  if (lists.length === 0) return null;

  const everSaved: Record<string, number> = {};
  for (const [key, at] of Object.entries(isRecord(value.everSaved) ? value.everSaved : {})) {
    if (typeof at === "number") everSaved[key] = at;
  }

  const kept = lists.slice(0, MAX_LISTS);
  const activeListId = kept.some((list) => list.id === value.activeListId) ? String(value.activeListId) : kept[0].id;
  const notForMe: Record<string, number> = {};
  for (const [key, at] of Object.entries(isRecord(value.notForMe) ? value.notForMe : {})) {
    if (typeof at === "number") notForMe[key] = at;
  }

  const watched: Record<string, Watched> = {};
  for (const [key, entry] of Object.entries(isRecord(value.watched) ? value.watched : {})) {
    if (!isRecord(entry) || typeof entry.at !== "number") continue;
    const rating = typeof entry.rating === "number" && Number.isInteger(entry.rating) && entry.rating >= 1 && entry.rating <= MAX_RATING ? entry.rating : null;
    watched[key] = { at: entry.at, rating };
  }

  return withoutOrphans({ lists: kept, activeListId, items, everSaved, notForMe, watched });
}

/** The old single watchlist (`{ [key]: MediaItem }`), as a library with one list. */
export function migrateWatchlist(raw: string | null): Library {
  const library = emptyLibrary();
  if (!raw) return library;
  try {
    const value: unknown = JSON.parse(raw);
    if (!isRecord(value)) return library;
    const items = Object.values(value).filter(isMediaItem);
    const now = Date.now();
    return {
      ...library,
      lists: [{ ...library.lists[0], keys: items.map((item) => item.key) }],
      items: Object.fromEntries(items.map((item) => [item.key, item])),
      everSaved: Object.fromEntries(items.map((item) => [item.key, now])),
    };
  } catch {
    return library;
  }
}

/** Drop titles that are no longer on any list. Their history stays. */
function withoutOrphans(library: Library): Library {
  const used = new Set(library.lists.flatMap((list) => list.keys));
  const items = Object.fromEntries(Object.entries(library.items).filter(([key]) => used.has(key)));
  return { ...library, items };
}

export function findList(library: Library, listId: string): MyList | undefined {
  return library.lists.find((list) => list.id === listId);
}

export function activeList(library: Library): MyList {
  return findList(library, library.activeListId) ?? library.lists[0];
}

export function setActiveList(library: Library, listId: string): Library {
  return findList(library, listId) ? { ...library, activeListId: listId } : library;
}

/** A list's titles, oldest saved first. Unknown ids give an empty list. */
export function listItems(library: Library, listId: string): MediaItem[] {
  return (findList(library, listId)?.keys ?? []).map((key) => library.items[key]).filter((item) => item !== undefined);
}

/** Every saved title once, in the order it was first added to any list. */
export function allItems(library: Library): MediaItem[] {
  return Object.values(library.items);
}

/** Ids of the lists a title is on. */
export function listsWith(library: Library, key: string): string[] {
  return library.lists.filter((list) => list.keys.includes(key)).map((list) => list.id);
}

/** Add titles to one list (the active one when `listId` is left out). Titles already on it stay put. */
export function addToList(library: Library, add: MediaItem[], listId = library.activeListId): Library {
  if (!findList(library, listId)) return library;
  const now = Date.now();
  const items = { ...library.items };
  const everSaved = { ...library.everSaved };
  for (const item of add) {
    items[item.key] = item;
    everSaved[item.key] ??= now;
  }
  const lists = library.lists.map((list) =>
    list.id === listId ? { ...list, keys: [...new Set([...list.keys, ...add.map((item) => item.key)])] } : list,
  );
  return { ...library, lists, items, everSaved };
}

/** Take a title off one list, or off every list when `listId` is left out. */
export function removeFromList(library: Library, key: string, listId?: string): Library {
  const lists = library.lists.map((list) =>
    listId === undefined || list.id === listId ? { ...list, keys: list.keys.filter((k) => k !== key) } : list,
  );
  return withoutOrphans({ ...library, lists });
}

/** Mark a title watched, or not. Unmarking forgets its rating too. */
export function setWatched(library: Library, key: string, watched: boolean): Library {
  const next = { ...library.watched };
  if (watched) next[key] ??= { at: Date.now(), rating: null };
  else delete next[key];
  return { ...library, watched: next };
}

/** Rate a title out of 5 (null clears it). Rating it marks it watched. */
export function rateTitle(library: Library, key: string, rating: number | null): Library {
  const clean = rating !== null && Number.isInteger(rating) && rating >= 1 && rating <= MAX_RATING ? rating : null;
  const current = library.watched[key];
  return { ...library, watched: { ...library.watched, [key]: { at: current?.at ?? Date.now(), rating: clean } } };
}

/** Let every "Not for me" title back in. */
export function allowAll(library: Library): Library {
  return { ...library, notForMe: {} };
}

/** Let a "Not for me" title back in. */
export function allowAgain(library: Library, key: string): Library {
  const notForMe = { ...library.notForMe };
  delete notForMe[key];
  return { ...library, notForMe };
}

/** Never offer this title in a pick again. */
export function markNotForMe(library: Library, key: string): Library {
  return { ...library, notForMe: { ...library.notForMe, [key]: Date.now() } };
}

export function createList(library: Library, name: string): { library: Library; id: string | null } {
  const clean = cleanListName(name);
  if (!clean || library.lists.length >= MAX_LISTS) return { library, id: null };
  const id = crypto.randomUUID().slice(0, 8);
  return { library: { ...library, lists: [...library.lists, { id, name: clean, keys: [] }] }, id };
}

export function renameList(library: Library, listId: string, name: string): Library {
  const clean = cleanListName(name);
  if (!clean) return library;
  return { ...library, lists: library.lists.map((list) => (list.id === listId ? { ...list, name: clean } : list)) };
}

/** Delete a list and any titles only it held. The default list can't be deleted. Deleting the active list makes the default active. */
export function deleteList(library: Library, listId: string): Library {
  if (listId === library.lists[0].id) return library;
  const activeListId = library.activeListId === listId ? library.lists[0].id : library.activeListId;
  return withoutOrphans({ ...library, lists: library.lists.filter((list) => list.id !== listId), activeListId });
}
