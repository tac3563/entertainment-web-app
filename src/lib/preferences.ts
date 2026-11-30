import "server-only";
import { cookies } from "next/headers";

// Saved in cookies rather than localStorage so the server can read them and render pages already
// filtered, with no flash of "everything" first. Moves to the account once sign-in exists.

export const SERVICES_COOKIE = "cue_services";
export const REGION_COOKIE = "cue_region";

export const COOKIE_OPTIONS = {
  path: "/",
  maxAge: 60 * 60 * 24 * 365,
  sameSite: "lax",
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
} as const;

/** Parse a comma-separated list of TMDb provider ids, dropping anything that isn't one. */
export function parseServiceIds(value: string | undefined): number[] {
  const ids = (value ?? "")
    .split(",")
    .filter((id) => /^\d{1,6}$/.test(id))
    .map(Number);
  return [...new Set(ids)].sort((a, b) => a - b);
}

/** The streaming services the visitor said they have. Empty if they haven't picked any. */
export async function getMyServices(): Promise<number[]> {
  return parseServiceIds((await cookies()).get(SERVICES_COOKIE)?.value);
}

/** The country the visitor last picked, unvalidated. `resolveRegion` checks it. */
export async function getSavedRegion(): Promise<string | undefined> {
  return (await cookies()).get(REGION_COOKIE)?.value;
}
