import "server-only";
import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { COOKIE_OPTIONS } from "@/lib/preferences";

// There are no accounts: a visitor is a guest, known by a random id in a cookie. Rooms and saved
// lists hang off it. The server sets the cookie, so Safari's 7-day limit on script-written
// storage doesn't apply to it.

const GUEST_COOKIE = "cue_guest";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID.test(value);
}

/** This browser's guest id, or null if it has never saved anything to the server. */
export async function getGuestId(): Promise<string | null> {
  const value = (await cookies()).get(GUEST_COOKIE)?.value;
  return value && isUuid(value) ? value : null;
}

/** This browser's guest id, made and saved if it's new. Only callable where cookies can be set. */
export async function ensureGuestId(): Promise<string> {
  const existing = await getGuestId();
  if (existing) return existing;
  const id = randomUUID();
  (await cookies()).set(GUEST_COOKIE, id, COOKIE_OPTIONS);
  return id;
}

/** Make this browser a guest that already exists, e.g. when linking it to another device. */
export async function setGuestId(id: string) {
  (await cookies()).set(GUEST_COOKIE, id, COOKIE_OPTIONS);
}
