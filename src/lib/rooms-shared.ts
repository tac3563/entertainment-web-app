// Room values the browser needs too. `rooms.ts` is server-only, since it talks to the database.

/** How many places a ranking has, and the points each is worth (1st, 2nd, 3rd). */
export const RANK_POINTS = [3, 2, 1];

export type RoomRanking = {
  /** Your ranking, favourite first. */
  yours: string[];
  /** How many members have ranked. */
  rankedBy: number;
  /** Once everyone has ranked: the title with the most points, ties settled by the room's spin. */
  favourite: string | null;
};
