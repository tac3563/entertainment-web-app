// The last few searches, kept in this browser so the empty search box can offer them again.

const STORAGE_KEY = "cue-recent-searches";
const MAX_RECENT = 6;

export function readRecentSearches(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(value) ? value.filter((q): q is string => typeof q === "string").slice(0, MAX_RECENT) : [];
  } catch {
    return [];
  }
}

/** Put `query` first, dropping an older copy (in any case). Returns the new list. */
export function rememberSearch(query: string): string[] {
  const clean = query.trim().slice(0, 100);
  if (clean.length < 2) return readRecentSearches();
  const next = [clean, ...readRecentSearches().filter((q) => q.toLowerCase() !== clean.toLowerCase())].slice(0, MAX_RECENT);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Not remembered, but searching still works.
  }
  return next;
}

export function clearRecentSearches() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to clear.
  }
}
