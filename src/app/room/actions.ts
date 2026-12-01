"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { castVote, cleanKeys, cleanName, createRoom, joinRoom, type RoomRule, type VoteChoice } from "@/lib/rooms";

export type RoomFormState = { error: string } | null;

/** The database isn't configured (e.g. a fork without DATABASE_URL): say so instead of crashing. */
function isMissingDatabase(error: unknown) {
  return error instanceof Error && error.message.includes("DATABASE_URL");
}

const UNAVAILABLE = "Voting rooms aren't available right now. Try again in a moment.";

/** Start a room from a list or a comparison, then go to it. */
export async function startRoom(_previous: RoomFormState, form: FormData): Promise<RoomFormState> {
  const name = cleanName(form.get("name"));
  if (!name) return { error: "Add your name so the others know who's voting." };
  const keys = cleanKeys(form.getAll("key"));
  if (keys.length === 0) return { error: "There's nothing to vote on yet." };
  const rule: RoomRule = form.get("rule") === "majority" ? "majority" : "everyone";

  let id: string;
  try {
    id = await createRoom({ name, rule, keys });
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

  try {
    const joined = await joinRoom(roomId, { name, keys });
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
  try {
    const ok = await castVote(roomId, key, choice);
    if (ok) refresh();
    return ok;
  } catch (error) {
    console.error("Couldn't record a vote:", error);
    return false;
  }
}
