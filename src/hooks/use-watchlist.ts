"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { createLibrarySync } from "@/lib/library-sync";
import {
  activeList,
  addToList,
  allItems,
  createList as createListIn,
  deleteList as deleteListIn,
  type Library,
  listItems,
  listsWith,
  migrateWatchlist,
  parseLibrary,
  removeFromList,
  allowAgain as allowAgainIn,
  allowAll as allowAllIn,
  markNotForMe,
  rateTitle as rateTitleIn,
  renameList as renameListIn,
  setActiveList as setActiveListIn,
  setWatched as setWatchedIn,
} from "@/lib/my-lists";
import type { MediaItem } from "@/types/media";

// Lists saved in this browser, and synced in the background to the server copy kept for its guest
// id (see library-sync.ts). Components only use the hook's return value.

const STORAGE_KEY = "cue-lists";
/** The single watchlist from before there were several lists. Read once, moved into the first list. */
const LEGACY_KEY = "watchlist";

const listeners = new Set<() => void>();
let cache: { raw: string | null; legacy: string | null; library: Library } | null = null;

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    // Storage blocked (e.g. some private modes): behave as empty.
    return null;
  }
}

// Returns the same object until storage changes, as useSyncExternalStore requires.
function getSnapshot(): Library {
  const raw = read(STORAGE_KEY);
  const legacy = raw === null ? read(LEGACY_KEY) : null;
  if (cache && cache.raw === raw && cache.legacy === legacy) return cache.library;
  cache = { raw, legacy, library: parseLibrary(raw) ?? migrateWatchlist(legacy) };
  return cache.library;
}

// null on the server and during hydration, so the UI can tell "not loaded yet" from "empty".
function getServerSnapshot(): Library | null {
  return null;
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  librarySync.start();
  // Keep other tabs in sync.
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === LEGACY_KEY || event.key === null) onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

function write(library: Library) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(library));
    // The old list now lives in the new format, so the old copy can go.
    localStorage.removeItem(LEGACY_KEY);
  } catch (error) {
    console.error("Couldn't save your lists:", error);
  }
  listeners.forEach((listener) => listener());
}

const librarySync = createLibrarySync({ read: getSnapshot, write });

function update(change: (library: Library) => Library) {
  write(change(getSnapshot()));
  librarySync.scheduleSave();
}

export function useWatchlist() {
  const library = useSyncExternalStore<Library | null>(subscribe, getSnapshot, getServerSnapshot);

  const active = library ? activeList(library) : null;
  const items = useMemo(() => (library ? listItems(library, activeList(library).id) : []), [library]);

  /** Whether a title is on the active list. */
  const isSaved = useCallback((key: string) => !!library && activeList(library).keys.includes(key), [library]);

  /** One-tap save: on to the active list, or off it if it's already there. */
  const toggle = useCallback((item: MediaItem) => {
    update((current) => {
      const listId = activeList(current).id;
      return activeList(current).keys.includes(item.key) ? removeFromList(current, item.key, listId) : addToList(current, [item], listId);
    });
  }, []);

  /** Save several at once (e.g. "Save all" on a shared list). Already-saved titles stay as they are. */
  const addAll = useCallback((add: MediaItem[], listId?: string) => {
    update((current) => addToList(current, add, listId));
  }, []);

  const removeFrom = useCallback((key: string, listId: string) => {
    update((current) => removeFromList(current, key, listId));
  }, []);

  const notForMe = useCallback((key: string) => {
    update((current) => markNotForMe(current, key));
  }, []);

  const allowAgain = useCallback((key: string) => {
    update((current) => allowAgainIn(current, key));
  }, []);

  const allowAll = useCallback(() => {
    update((current) => allowAllIn(current));
  }, []);

  const setWatched = useCallback((key: string, watched: boolean) => {
    update((current) => setWatchedIn(current, key, watched));
  }, []);

  const rate = useCallback((key: string, rating: number | null) => {
    update((current) => rateTitleIn(current, key, rating));
  }, []);

  const setActiveList = useCallback((listId: string) => {
    update((current) => setActiveListIn(current, listId));
  }, []);

  /** Returns the new list's id, or null if the name was empty or there are too many lists. */
  const createList = useCallback((name: string): string | null => {
    let id: string | null = null;
    update((current) => {
      const result = createListIn(current, name);
      id = result.id;
      return result.library;
    });
    return id;
  }, []);

  const renameList = useCallback((listId: string, name: string) => {
    update((current) => renameListIn(current, listId, name));
  }, []);

  const deleteList = useCallback((listId: string) => {
    update((current) => deleteListIn(current, listId));
  }, []);

  return {
    ready: library !== null,
    /** The active list's titles, oldest saved first. */
    items,
    /** Every saved title once, across all lists. */
    allItems: library ? allItems(library) : [],
    lists: library?.lists ?? [],
    /** The list you're using: My cue shows it, and one-tap saves go to it. Null until loaded. */
    activeList: active,
    itemsIn: (listId: string) => (library ? listItems(library, listId) : []),
    listsWith: (key: string) => (library ? listsWith(library, key) : []),
    everSaved: library?.everSaved ?? {},
    /** Titles you've said "Not for me" to. */
    hidden: library?.notForMe ?? {},
    notForMe,
    allowAgain,
    allowAll,
    /** Titles you've watched, with your rating. */
    watched: library?.watched ?? {},
    setWatched,
    rate,
    isSaved,
    toggle,
    addAll,
    removeFrom,
    setActiveList,
    createList,
    renameList,
    deleteList,
  };
}
