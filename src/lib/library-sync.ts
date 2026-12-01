import type { LibraryResponse } from "@/app/api/library/route";
import { mergeLibraries, sameLibrary } from "@/lib/library-merge";
import type { SaveResult } from "@/lib/library-store";
import { emptyLibrary, type Library, parseLibrary } from "@/lib/my-lists";

// Keeps this browser's lists in step with the copy saved on the server for its guest id.
// localStorage stays the working copy, so saving a title never waits on the network: changes are
// sent shortly after they're made, and the server's copy is fetched on load and whenever the tab
// comes back into view. Alongside the working copy we keep the last copy both sides agreed on,
// which is what lets a three-way merge tell "removed here" from "added elsewhere".

const SYNCED_KEY = "cue-lists-synced";
const REVISION_KEY = "cue-lists-revision";
const SAVE_DELAY_MS = 800;
/** Browsers refuse `keepalive` bodies over 64 KB. */
const KEEPALIVE_LIMIT = 60_000;
/** Saves that lose a race with another device merge and try again, this many times in all. */
const MAX_ATTEMPTS = 3;

export type LocalLibrary = { read: () => Library; write: (library: Library) => void };

/** The server's copy as far as this browser knows. A null revision: nothing saved there yet. */
type ServerCopy = { revision: string | null; library: Library | null };

function getItem(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function setItem(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Storage blocked: the next sync starts from scratch and merges, so nothing is lost.
  }
}

function readSynced(): { revision: string | null; library: Library } {
  return { revision: getItem(REVISION_KEY), library: parseLibrary(getItem(SYNCED_KEY)) ?? emptyLibrary() };
}

function writeSynced(revision: string | null, library: Library) {
  setItem(SYNCED_KEY, JSON.stringify(library));
  setItem(REVISION_KEY, revision);
}

async function fetchServerCopy(): Promise<LibraryResponse | null> {
  try {
    const response = await fetch("/api/library", { cache: "no-store" });
    return response.ok ? ((await response.json()) as LibraryResponse) : null;
  } catch {
    return null;
  }
}

async function saveServerCopy(library: Library, revision: string | null, keepalive: boolean): Promise<SaveResult | null> {
  const body = JSON.stringify({ library, revision });
  try {
    const response = await fetch("/api/library", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: keepalive && body.length < KEEPALIVE_LIMIT,
    });
    return response.ok ? ((await response.json()) as SaveResult) : null;
  } catch {
    return null;
  }
}

export function createLibrarySync(local: LocalLibrary) {
  let started = false;
  let saveTimer: ReturnType<typeof setTimeout> | undefined;
  // One sync at a time, in order, so two can't race each other from the same tab.
  let queue = Promise.resolve();

  function enqueue(task: () => Promise<void>) {
    queue = queue.then(task).catch((error: unknown) => console.error("Couldn't sync your lists:", error));
  }

  /** Bring this browser and the server into line, given the server's copy. */
  async function reconcile(server: ServerCopy, keepalive = false) {
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      const synced = readSynced();
      let next = local.read();
      const serverMoved = server.revision !== synced.revision;

      if (serverMoved && server.library) {
        if (sameLibrary(next, synced.library)) {
          // Nothing changed here since the last sync: take the server's copy as it is.
          local.write(server.library);
          writeSynced(server.revision, server.library);
          return;
        }
        next = mergeLibraries(server.library, next, synced.library);
        local.write(next);
      }

      const serverHas = serverMoved ? (server.library ?? emptyLibrary()) : synced.library;
      if (sameLibrary(next, serverHas)) {
        writeSynced(server.revision, next);
        return;
      }

      const result = await saveServerCopy(next, server.revision, keepalive);
      // Offline or the server's down: the next change or visit tries again.
      if (!result) return;
      if (result.status === "saved") {
        writeSynced(result.revision, next);
        return;
      }
      server = result;
    }
  }

  async function pull() {
    const server = await fetchServerCopy();
    if (server) await reconcile(server);
  }

  function push(keepalive: boolean) {
    const synced = readSynced();
    return reconcile(synced, keepalive);
  }

  /** Send a pending save now, as the tab is hidden or closed. */
  function flush() {
    if (saveTimer === undefined) return;
    clearTimeout(saveTimer);
    saveTimer = undefined;
    enqueue(() => push(true));
  }

  return {
    /** Fetch the server's copy now, and again whenever the tab comes back. Safe to call more than once. */
    start() {
      if (started) return;
      started = true;
      enqueue(pull);
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") enqueue(pull);
        else flush();
      });
      window.addEventListener("pagehide", flush);
      window.addEventListener("online", () => enqueue(pull));
    },
    /** Save to the server shortly, once a burst of changes settles. */
    scheduleSave() {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        saveTimer = undefined;
        enqueue(() => push(false));
      }, SAVE_DELAY_MS);
    },
  };
}
