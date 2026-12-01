import { sql } from "drizzle-orm";
import { boolean, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import type { Library } from "@/lib/my-lists";

// Decide-together rooms: a group votes on a pool of titles, and the titles enough of them say
// yes to become matches. No accounts: people are anonymous guests, known by a cookie (see guest.ts).

/** One vote. Rooms expire, so nothing here is kept for long. */
export const rooms = pgTable("rooms", {
  /** Random and unguessable: the room link is the only way in. */
  id: text("id").primaryKey(),
  /** What makes a match: everyone says yes, or more than half do. */
  rule: text("rule", { enum: ["everyone", "majority"] }).notNull().default("everyone"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

/** A person in a room. The same browser (guest) can be in many rooms, once each. */
export const roomMembers = pgTable(
  "room_members",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    roomId: text("room_id")
      .notNull()
      .references(() => rooms.id, { onDelete: "cascade" }),
    /** From the visitor's `cue_guest` cookie. */
    guestId: uuid("guest_id").notNull(),
    name: text("name").notNull(),
    /** TMDb provider ids of the streaming services they have, from their cookie when they joined. */
    services: integer("services").array().notNull().default(sql`'{}'::integer[]`),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("room_members_room_guest").on(t.roomId, t.guestId)],
);

/** The pool of titles to vote on, in the order the deck shows them. */
export const roomTitles = pgTable(
  "room_titles",
  {
    roomId: text("room_id")
      .notNull()
      .references(() => rooms.id, { onDelete: "cascade" }),
    /** `MediaItem.key`, e.g. `movie-550`. */
    key: text("key").notNull(),
    /** Lower comes first. Titles on more people's lists start lower. */
    position: integer("position").notNull(),
    addedBy: uuid("added_by").references(() => roomMembers.id, { onDelete: "set null" }),
  },
  (t) => [primaryKey({ columns: [t.roomId, t.key] })],
);

/** One person's yes or no on one title. Never shown to others, only counted. */
export const votes = pgTable(
  "votes",
  {
    roomId: text("room_id")
      .notNull()
      .references(() => rooms.id, { onDelete: "cascade" }),
    memberId: uuid("member_id")
      .notNull()
      .references(() => roomMembers.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    yes: boolean("yes").notNull(),
    /** "Not this one, for any of us": a vetoed title can't match. Each member has one veto per room. */
    veto: boolean("veto").notNull().default(false),
    /** "Seen it, would rewatch": a yes from someone who's already seen it. Counted, never shown by name. */
    seen: boolean("seen").notNull().default(false),
    votedAt: timestamp("voted_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.memberId, t.key] }), index("votes_room_key").on(t.roomId, t.key)],
);

/** Each member's top 3 among a room's matches (rank 1 is their favourite). Only ever summed into points. */
export const rankings = pgTable(
  "rankings",
  {
    roomId: text("room_id")
      .notNull()
      .references(() => rooms.id, { onDelete: "cascade" }),
    memberId: uuid("member_id")
      .notNull()
      .references(() => roomMembers.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    rank: integer("rank").notNull(),
  },
  (t) => [primaryKey({ columns: [t.memberId, t.rank] }), index("rankings_room").on(t.roomId)],
);

/**
 * A guest's saved lists, so they survive the browser clearing its storage. One row per guest,
 * the whole library as JSON: it's only ever read and written whole.
 */
export const libraries = pgTable("libraries", {
  guestId: uuid("guest_id").primaryKey(),
  data: jsonb("data").$type<Library>().notNull(),
  /** Random, new on every save. A save names the revision it started from, so stale ones are refused. */
  revision: uuid("revision").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** One-time links that let another device share a guest's lists. Deleted when used. */
export const deviceLinks = pgTable("device_links", {
  /** Random and unguessable: whoever opens the link gets the lists. */
  token: text("token").primaryKey(),
  guestId: uuid("guest_id").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

/**
 * How often one visitor has done something rate-limited in the current window, e.g. started rooms
 * this hour. One row per visitor and limit, reused window after window, so it stays small.
 */
export const rateLimits = pgTable("rate_limits", {
  /** The limit's name and a hash of the visitor's IP, e.g. `room-create:3f9a…`. Never the IP itself. */
  key: text("key").primaryKey(),
  windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
  count: integer("count").notNull(),
});
