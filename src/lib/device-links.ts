import "server-only";
import { randomBytes } from "node:crypto";
import { and, eq, gt, lt } from "drizzle-orm";
import { getDb } from "@/db";
import { deviceLinks } from "@/db/schema";
import { ensureGuestId, getGuestId, setGuestId } from "@/lib/guest";
import { moveLibrary } from "@/lib/library-store";
import { moveRoomMemberships } from "@/lib/rooms";

// Using Cue on another device, without an account: one device makes a one-time link, and opening
// it on another device makes that one the same guest, so both share lists (and rooms).

/** Long enough to find your phone, short enough that a forgotten link is soon useless. */
export const LINK_LIFETIME_MS = 15 * 60 * 1000;
const TOKEN = /^[A-Za-z0-9_-]{24}$/;

export function isLinkToken(value: string): boolean {
  return TOKEN.test(value);
}

/** A new link for this browser's guest. Clears out expired ones while it's there. */
export async function createDeviceLink(): Promise<{ token: string; expiresAt: Date }> {
  const guestId = await ensureGuestId();
  const token = randomBytes(18).toString("base64url");
  const expiresAt = new Date(Date.now() + LINK_LIFETIME_MS);
  const db = getDb();
  await db.delete(deviceLinks).where(lt(deviceLinks.expiresAt, new Date()));
  await db.insert(deviceLinks).values({ token, guestId, expiresAt });
  return { token, expiresAt };
}

/** Whether a link can still be used. Only looks: opening the page must not use it up. */
export async function isDeviceLinkLive(token: string): Promise<boolean> {
  if (!isLinkToken(token)) return false;
  const [row] = await getDb()
    .select({ token: deviceLinks.token })
    .from(deviceLinks)
    .where(and(eq(deviceLinks.token, token), gt(deviceLinks.expiresAt, new Date())));
  return row !== undefined;
}

/**
 * Use a link: this browser becomes the guest who made it, bringing along what it had saved.
 * False when the link has expired or was already used.
 */
export async function redeemDeviceLink(token: string): Promise<boolean> {
  if (!isLinkToken(token)) return false;
  // Deleting it is what claims it, so two devices can't both use one link.
  const [link] = await getDb()
    .delete(deviceLinks)
    .where(and(eq(deviceLinks.token, token), gt(deviceLinks.expiresAt, new Date())))
    .returning({ guestId: deviceLinks.guestId });
  if (!link) return false;

  const current = await getGuestId();
  if (current && current !== link.guestId) {
    await moveLibrary(current, link.guestId);
    await moveRoomMemberships(current, link.guestId);
  }
  await setGuestId(link.guestId);
  return true;
}
