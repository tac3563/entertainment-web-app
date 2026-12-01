import { describe, expect, it } from "vitest";
import { castVote, createRoom, getRoom, joinRoom, setRanking } from "@/lib/rooms";
import { request } from "../../test/request";

const KEYS = ["movie-1", "movie-2", "movie-3"];

/** Make this the request of a visitor with this guest id. */
function as(guest: string) {
  request.reset();
  request.setCookie("cue_guest", guest);
}

/** A two-person room: Sam starts it and Alex joins, adding their own titles. */
async function roomForTwo() {
  request.reset();
  const id = await createRoom({ name: "Sam", rule: "everyone", keys: KEYS, services: [8, 337] });
  const sam = request.cookie("cue_guest")!;
  request.reset();
  await joinRoom(id, { name: "Alex", keys: ["movie-4", "movie-1"], services: [8] });
  const alex = request.cookie("cue_guest")!;
  return { id, sam, alex };
}

describe("rooms", () => {
  it("adds a joiner's own titles to the end of the pool, skipping ones already in it", async () => {
    const { id } = await roomForTwo();
    const view = await getRoom(id);
    if (view.status !== "open") throw new Error("room isn't open");
    expect(view.keys).toEqual([...KEYS, "movie-4"]);
    expect(view.members.map((m) => m.name)).toEqual(["Sam", "Alex"]);
    expect(view.sharedServices).toEqual([8]);
  });

  it("matches a title once both say yes, and never shows anyone else's votes", async () => {
    const { id, sam, alex } = await roomForTwo();
    as(sam);
    await castVote(id, "movie-1", "yes");
    await castVote(id, "movie-2", "yes");
    as(alex);
    await castVote(id, "movie-1", "yes");
    await castVote(id, "movie-2", "no");

    const view = await getRoom(id);
    if (view.status !== "open") throw new Error("room isn't open");
    expect(view.matches).toEqual(["movie-1"]);
    expect(view.yourVotes).toEqual({ "movie-1": true, "movie-2": false });
  });

  it("moves a veto rather than giving a second one", async () => {
    const { id, sam } = await roomForTwo();
    as(sam);
    await castVote(id, "movie-1", "veto");
    await castVote(id, "movie-2", "veto");
    const view = await getRoom(id);
    if (view.status !== "open") throw new Error("room isn't open");
    expect(view.yourVeto).toBe("movie-2");
  });

  it("refuses votes from someone who hasn't joined, and on titles not in the pool", async () => {
    const { id, sam } = await roomForTwo();
    request.reset();
    expect(await castVote(id, "movie-1", "yes")).toBe(false);
    as(sam);
    expect(await castVote(id, "movie-99", "yes")).toBe(false);
  });

  it("shows the group favourite once everyone has ranked, counting only matches", async () => {
    const { id, sam, alex } = await roomForTwo();
    for (const who of [sam, alex]) {
      as(who);
      for (const key of KEYS) await castVote(id, key, "yes");
    }
    as(sam);
    await setRanking(id, ["movie-2", "movie-1", "movie-4"]);
    let view = await getRoom(id);
    if (view.status !== "open") throw new Error("room isn't open");
    expect(view.ranking.favourite).toBeNull();

    as(alex);
    await setRanking(id, ["movie-2", "movie-3"]);
    view = await getRoom(id);
    if (view.status !== "open") throw new Error("room isn't open");
    expect(view.ranking.yours).toEqual(["movie-2", "movie-3"]);
    expect(view.ranking.favourite).toBe("movie-2");
  });

  it("says when a room doesn't exist", async () => {
    expect((await getRoom("abcdefghij")).status).toBe("missing");
  });
});
