import { emptyLibrary, type Library, MAX_LISTS, type MyList, parseLibrary } from "@/lib/my-lists";

// When this browser and the server have both changed since they last agreed, combine them with a
// three-way merge: start from the server's copy and replay what this browser changed since `base`
// (the copy both last agreed on). Edits on two devices both survive, removals included.

/** JSON with object keys sorted, so two copies compare equal whatever order their keys came back in. */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(value, (_key, inner: unknown) => {
    if (typeof inner !== "object" || inner === null || Array.isArray(inner)) return inner;
    return Object.fromEntries(Object.entries(inner).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
  });
}

export function sameLibrary(a: Library, b: Library): boolean {
  return canonicalJson(a) === canonicalJson(b);
}

/** Per key: this browser's value if it changed (added, edited or removed) since `base`, otherwise the server's. */
function mergeRecord<T>(server: Record<string, T>, local: Record<string, T>, base: Record<string, T>): Record<string, T> {
  const result = { ...server };
  for (const key of new Set([...Object.keys(local), ...Object.keys(base)])) {
    const inLocal = Object.hasOwn(local, key);
    if (inLocal === Object.hasOwn(base, key) && canonicalJson(local[key]) === canonicalJson(base[key])) continue;
    if (inLocal) result[key] = local[key];
    else delete result[key];
  }
  return result;
}

/** The server's order, minus what this browser removed, plus what it added at the end. */
function mergeKeys(server: string[], local: string[], base: string[]): string[] {
  const removed = new Set(base.filter((key) => !local.includes(key)));
  const added = local.filter((key) => !base.includes(key));
  return [...new Set([...server.filter((key) => !removed.has(key)), ...added])];
}

function mergeLists(server: MyList[], local: MyList[], base: MyList[]): MyList[] {
  const localById = new Map(local.map((list) => [list.id, list]));
  const baseById = new Map(base.map((list) => [list.id, list]));
  const serverIds = new Set(server.map((list) => list.id));

  const merged: MyList[] = [];
  for (const list of server) {
    const mine = localById.get(list.id);
    const was = baseById.get(list.id);
    if (!mine) {
      // Deleted here, or never seen here (made on another device).
      if (!was) merged.push(list);
      continue;
    }
    const from = was ?? { ...list, keys: [] };
    merged.push({
      id: list.id,
      name: mine.name !== from.name ? mine.name : list.name,
      keys: mergeKeys(list.keys, mine.keys, from.keys),
    });
  }
  // Made here since the last sync. A list deleted elsewhere but still in `base` stays deleted.
  const madeHere = local.filter((list) => !serverIds.has(list.id) && !baseById.has(list.id));
  return [...merged, ...madeHere].slice(0, MAX_LISTS);
}

/**
 * Combine the server's library with this browser's, given the copy both last agreed on. With no
 * shared history, pass an empty library as `base`: everything on either side is kept.
 */
export function mergeLibraries(server: Library, local: Library, base: Library = emptyLibrary()): Library {
  const lists = mergeLists(server.lists, local.lists, base.lists);

  // A title's details come from whichever side still has them, so every key on a list keeps its title.
  const items = { ...local.items, ...server.items, ...mergeRecord(server.items, local.items, base.items) };

  const everSaved = { ...server.everSaved };
  for (const [key, at] of Object.entries(local.everSaved)) everSaved[key] = Math.min(at, everSaved[key] ?? at);

  const merged: Library = {
    lists,
    activeListId: local.activeListId !== base.activeListId ? local.activeListId : server.activeListId,
    items,
    everSaved,
    notForMe: mergeRecord(server.notForMe, local.notForMe, base.notForMe),
    watched: mergeRecord(server.watched, local.watched, base.watched),
  };
  // Tidies the result the same way a stored library is: drops titles on no list, fixes a missing active list.
  return parseLibrary(JSON.stringify(merged)) ?? server;
}
