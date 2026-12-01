"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { getMyServices } from "@/lib/preferences";
import { isRateLimited, LIMITS, RATE_LIMITED } from "@/lib/rate-limit";
import { resolveRegion } from "@/lib/region";
import { addToPool, castVote, cleanKeys, cleanName, createRoom, getRoom, joinRoom, setRanking, type RoomRule, type VoteChoice } from "@/lib/rooms";
import { discoverTitles } from "@/lib/tmdb";

export type RoomFormState = { error: string } | null;

/** The database isn't configured (e.g. a fork without DATABASE_URL): say so instead of crashing. */
function isMissingDatabase(error: unknown) {
  return error instanceof Error && error.message.includes("DATABASE_URL");
}

const UNAVAILABLE = "Voting rooms aren't available right now. Try again in a moment.";

/** Popular titles added at a time, to a new room or by "Add what you can all watch". */
const POPULAR_BATCH = 40;

/**
 * Popular titles included with `services` (subscription or free, never rent or buy), or everything
 * streaming in the visitor's country when there are none, leaving out `exclude`.
 */
async function popularKeys(services: number[], exclude: string[] = []): Promise<string[]> {
  const region = await resolveRegion(undefined);
  const pages = await Promise.all(
    [1, 2, 3].map((page) => discoverTitles({ kinds: ["movie", "tv"], region, services, sort: "popular", page })),
  );
  // Popularity shifts between requests, so a title can be on two pages.
  const keys = [...new Set(pages.flatMap((page) => page.items.map((item) => item.key)))];
  return keys.filter((key) => !exclude.includes(key)).slice(0, POPULAR_BATCH);
}

/** Start a room from a list, a comparison or what's popular on your services, then go to it. */
export async function startRoom(_previous: RoomFormState, form: FormData): Promise<RoomFormState> {
  const name = cleanName(form.get("name"));
  if (!name) return { error: "Add your name so the others know who's voting." };
  const popular = form.get("source") === "popular";
  const listed = cleanKeys(form.getAll("key"));
  if (!popular && listed.length === 0) return { error: "There's nothing to vote on yet." };
  const rule: RoomRule = form.get("rule") === "majority" ? "majority" : "everyone";
  if (await isRateLimited(LIMITS.roomCreate)) return { error: RATE_LIMITED };

  let id: string;
  try {
    const services = await getMyServices();
    const keys = popular ? await popularKeys(services) : listed;
    if (keys.length === 0) return { error: "Nothing's streaming on your services right now. Try choosing more services." };
    id = await createRoom({ name, rule, keys, services });
  } catch (error) {
    console.error("Couldn't create a room:", error);
    return { error: isMissingDatabase(error) ? "Voting rooms aren't set up on this site yet." : UNAVAILABLE };
  }
  // Outside the try: redirect() works by throwing, which the catch would swallow.
  redirect(`/room/${id}`);
}

/** Join a room by its link, optionally adding your own list to the pool. */
export async function joinRoomAction(roomId: string, _previous: RoomFormState, form: FormData): Promise<RoomFormState> {
  const name = cleanName(form.get("name"));
  if (!name) return { error: "Add your name so the others know who's voting." };
  const keys = form.get("addMine") === "on" ? cleanKeys(form.getAll("key")) : [];
  if (await isRateLimited(LIMITS.roomJoin)) return { error: RATE_LIMITED };

  try {
    const joined = await joinRoom(roomId, { name, keys, services: await getMyServices() });
    if (!joined) return { error: "This room has ended. Ask for a new link." };
  } catch (error) {
    console.error("Couldn't join a room:", error);
    return { error: UNAVAILABLE };
  }
  // Setting the guest cookie re-renders the page, which now shows you as a member.
  return null;
}

/** Vote yes or no on one title. Refreshes the room, so progress and matches update in the same trip. */
export async function voteAction(roomId: string, key: string, choice: VoteChoice): Promise<boolean> {
  if (choice !== "yes" && choice !== "no" && choice !== "veto" && choice !== "seen") return false;
  if (await isRateLimited(LIMITS.vote)) return false;
  try {
    const ok = await castVote(roomId, key, choice);
    if (ok) refresh();
    return ok;
  } catch (error) {
    console.error("Couldn't record a vote:", error);
    return false;
  }
}

export type AddSharedState = { added: number } | { error: string } | null;

/**
 * Match mode: add popular titles that are on a service everyone in the room has (subscription or
 * free, never rent or buy) to the end of the pool. Titles already in it are skipped.
 */
export async function addSharedTitlesAction(roomId: string): Promise<AddSharedState> {
  if (await isRateLimited(LIMITS.roomChange)) return { error: RATE_LIMITED };
  try {
    const view = await getRoom(roomId);
    if (view.status !== "open" || !view.you) return { error: "Join the room to add titles." };
    if (view.sharedServices.length === 0) return { error: "There's no service you all have yet." };

    const added = await addToPool(roomId, await popularKeys(view.sharedServices, view.keys));
    if (added === null) return { error: "Join the room to add titles." };
    if (added > 0) refresh();
    return { added };
  } catch (error) {
    console.error("Couldn't add shared titles:", error);
    return { error: UNAVAILABLE };
  }
}

/** Save your top 3 among the room's matches, favourite first. */
export async function rankAction(roomId: string, keys: string[]): Promise<boolean> {
  if (await isRateLimited(LIMITS.roomChange)) return false;
  try {
    const ok = await setRanking(roomId, cleanKeys(keys));
    if (ok) refresh();
    return ok;
  } catch (error) {
    console.error("Couldn't save a ranking:", error);
    return false;
  }
}
