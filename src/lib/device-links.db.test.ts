import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { getDb } from "@/db";
import { deviceLinks } from "@/db/schema";
import { createDeviceLink, isDeviceLinkLive, redeemDeviceLink } from "@/lib/device-links";
import { getStoredLibrary, saveLibrary } from "@/lib/library-store";
import { createRoom, getMyRooms, joinRoom } from "@/lib/rooms";
import { keysOf, libraryWith } from "../../test/fixtures";
import { request } from "../../test/request";

const GUEST_COOKIE = "cue_guest";

/** A visitor with a guest id and some saved lists. Returns their guest id. */
async function visitorWithLists(...ids: number[]): Promise<string> {
  const { token } = await createDeviceLink(); // Any call that makes a guest id will do.
  await getDb().delete(deviceLinks).where(eq(deviceLinks.token, token));
  const guest = request.cookie(GUEST_COOKIE)!;
  await saveLibrary(guest, libraryWith(...ids), null);
  return guest;
}

describe("device links", () => {
  it("makes the other device the same guest, merging its lists into the first's", async () => {
    const phone = await visitorWithLists(1);
    const { token } = await createDeviceLink();

    request.reset();
    const laptop = await visitorWithLists(2);
    expect(await isDeviceLinkLive(token)).toBe(true);
    expect(await redeemDeviceLink(token)).toBe(true);

    expect(request.cookie(GUEST_COOKIE)).toBe(phone);
    expect(keysOf((await getStoredLibrary(phone))!.library)).toEqual(["movie-1", "movie-2"]);
    expect(await getStoredLibrary(laptop)).toBeNull();
  });

  it("works once", async () => {
    await visitorWithLists(1);
    const { token } = await createDeviceLink();
    request.reset();

    expect(await redeemDeviceLink(token)).toBe(true);
    expect(await isDeviceLinkLive(token)).toBe(false);
    expect(await redeemDeviceLink(token)).toBe(false);
  });

  it("refuses an expired link", async () => {
    await visitorWithLists(1);
    const { token } = await createDeviceLink();
    await getDb().update(deviceLinks).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(deviceLinks.token, token));
    request.reset();

    expect(await isDeviceLinkLive(token)).toBe(false);
    expect(await redeemDeviceLink(token)).toBe(false);
  });

  it("brings the other device's rooms along, and keeps a room both were in once", async () => {
    // The phone starts a room; the laptop starts one and joins the phone's.
    const phone = await visitorWithLists(1);
    const shared = await createRoom({ name: "Phone", rule: "everyone", keys: ["movie-1"], services: [] });
    const { token } = await createDeviceLink();

    request.reset();
    await visitorWithLists(2);
    const laptopOnly = await createRoom({ name: "Laptop", rule: "everyone", keys: ["movie-2"], services: [] });
    await joinRoom(shared, { name: "Laptop", keys: [], services: [] });

    await redeemDeviceLink(token);

    expect(request.cookie(GUEST_COOKIE)).toBe(phone);
    expect((await getMyRooms()).map((room) => room.id).sort()).toEqual([laptopOnly, shared].sort());
  });
});
