import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { JoinRoom } from "@/components/join-room";
import { RoomRefresher } from "@/components/room-refresher";
import { TmdbImage } from "@/components/tmdb-image";
import { MatchSpin } from "@/components/match-spin";
import { RankMatches } from "@/components/rank-matches";
import { RoomServices } from "@/components/room-services";
import { VoteDeck } from "@/components/vote-deck";
import { MediaGrid, MediaGridSkeleton, Section } from "@/components/media-grid";
import { ShareButton } from "@/components/share-button";
import { getRoom, type RoomMember, type RoomView } from "@/lib/rooms";
import { getMediaItem } from "@/lib/tmdb";
import { titleHref, type MediaItem } from "@/types/media";
import { parseTitleKey } from "@/lib/shared-lists";

export const metadata: Metadata = {
  title: "Pick together",
  description: "Vote yes or no together, and see what you all want to watch.",
  // Rooms are private links that expire. Nothing here is worth indexing.
  robots: { index: false },
};

const HEADING = "Pick together";

/**
 * Rooms are made at runtime, so none can be prerendered. Cache Components still needs one param
 * to check the route at build time (the site header reads the URL); this placeholder isn't a real
 * room and renders as "doesn't exist".
 */
export function generateStaticParams() {
  return [{ id: "placeholder" }];
}

export default function RoomPage({ params }: PageProps<"/room/[id]">) {
  return (
    <Suspense
      fallback={
        <Section id="room" as="h1" title={HEADING}>
          <MediaGridSkeleton count={8} />
        </Section>
      }
    >
      <Room params={params} />
    </Suspense>
  );
}

async function Room({ params }: Pick<PageProps<"/room/[id]">, "params">) {
  // Rooms are live data: never prerender or cache them.
  await connection();
  const { id } = await params;

  let view: RoomView;
  try {
    view = await getRoom(id);
  } catch (error) {
    console.error("Couldn't load a room:", error);
    return <Notice title="Voting rooms aren't available right now" body="Try the link again in a moment." />;
  }

  if (view.status === "missing") {
    return <Notice title="This room doesn't exist" body="Check the link, or start a new vote from a shared list." />;
  }
  if (view.status === "expired") {
    return <Notice title="This vote has ended" body="Rooms close after two days. Start a new one from a shared list." />;
  }

  // Up to 150 lookups at once can hit TMDb's rate limit on a cold cache. A title that fails is left
  // out of this render and comes back on the next refresh, rather than one error failing the room.
  const lookups = await Promise.allSettled(
    view.keys.map((key) => {
      const title = parseTitleKey(key);
      return title ? getMediaItem(title.kind, title.id) : null;
    }),
  );
  const failed = lookups.filter((lookup) => lookup.status === "rejected");
  if (failed.length > 0) console.error(`Couldn't load ${failed.length} of a room's titles:`, failed[0].reason);
  const items = lookups.map((lookup) => (lookup.status === "fulfilled" ? lookup.value : null)).filter((item) => item !== null);

  const byKey = new Map(items.map((item) => [item.key, item]));
  const pick = (keys: string[]) => keys.map((key) => byKey.get(key)).filter((item) => item !== undefined);
  const matched = pick(view.matches);
  const closest = pick(view.closest);

  if (!view.you) {
    const starter = view.members[0]?.name;
    return (
      <section aria-labelledby="room" className="flex flex-col items-start gap-6">
        <div className="flex flex-col gap-2">
          <p className="font-mono text-xs tracking-label text-accent uppercase">You&apos;re invited</p>
          <h1 id="room" className="font-display text-display-lg leading-none font-extrabold tracking-display text-balance">
            {starter ? `Help ${starter} pick something to watch` : "Help pick something to watch"}
          </h1>
          <p className="text-fg-soft">
            {people(view.members)} {view.members.length === 1 ? "is" : "are"} in, voting on {items.length}{" "}
            {items.length === 1 ? "title" : "titles"}. Say yes or no to each; you&apos;ll only see what you agree on.
          </p>
        </div>
        <JoinRoom roomId={view.id} />
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div className="flex flex-col gap-3">
          <h1 id="room" className="font-display text-display-lg leading-none font-extrabold tracking-display">
            {HEADING}
          </h1>
          <Members members={view.members} total={view.keys.length} />
          <p className="text-fg-soft">
            {view.rule === "everyone" ? "It's a match when everyone says yes." : "It's a match when most of you say yes."}{" "}
            {view.members.length < 2 && "Send the link to whoever you're watching with."}
          </p>
        </div>
        <ShareButton
          title="Pick something to watch with me"
          path={`/room/${view.id}`}
          text="Help me pick something to watch: vote yes or no on Cue"
          label="Invite people"
          copyLabel="Copy invite link"
          className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-fg px-5 font-semibold text-bg transition-transform duration-200 ease-out-expo hover:scale-103 active:scale-95"
        />
      </div>
      <RoomServices roomId={view.id} members={view.members} shared={view.sharedServices} />
      {matched[0] && <MatchBanner item={matched[0]} more={matched.length - 1} />}

      <VoteDeck roomId={view.id} items={items} votes={view.yourVotes} veto={view.yourVeto} />

      <Section id="matches" title={matched.length > 0 ? "Your matches" : "Matches"}>
        {matched.length > 1 ? (
          <div className="flex flex-col gap-6">
            <RankMatches roomId={view.id} matches={matched} ranking={view.ranking} members={view.members.length} />
            {/* Once everyone's ranked there's a favourite, so a spin would only second-guess it. */}
            {!view.ranking.favourite && <MatchSpin roomId={view.id} matches={matched} />}
            <MediaGrid showNotForMe items={matched} badges={seenBadges(view.seenCounts)} />
          </div>
        ) : matched.length > 0 ? (
          <MediaGrid showNotForMe items={matched} badges={seenBadges(view.seenCounts)} />
        ) : closest.length > 0 ? (
          <div className="flex flex-col gap-4">
            <p className="text-fg-soft">
              Nothing got {view.rule === "everyone" ? "everyone's" : "enough"} yes. These came closest:
            </p>
            <MediaGrid showNotForMe items={closest} />
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-line-strong p-8 text-muted">
            {view.members.length < 2
              ? "Matches appear once someone else joins and votes. Send them the link."
              : "No matches yet. They appear here as soon as you agree on one."}
          </p>
        )}
      </Section>

      <details className="group">
        <summary className="w-fit cursor-pointer list-none font-medium text-fg-soft hover:text-fg [&::-webkit-details-marker]:hidden">
          <span className="group-open:hidden">See everything up for the vote ({items.length})</span>
          <span className="hidden group-open:inline">Hide the full list</span>
        </summary>
        <div className="pt-5">
          <MediaGrid showNotForMe items={items} />
        </div>
      </details>

      <RoomRefresher />
    </div>
  );
}

/** The first match, big, with the one thing to do next: go and watch it. */
function MatchBanner({ item, more }: { item: MediaItem; more: number }) {
  return (
    <section
      key={item.key}
      aria-labelledby="match"
      className="relative flex min-h-[220px] animate-rise items-end overflow-hidden rounded-panel bg-raised"
    >
      <TmdbImage path={item.backdropPath} alt="" sizes="(min-width: 1360px) 1264px, 100vw" />
      <div aria-hidden className="absolute inset-0 bg-[linear-gradient(90deg,rgb(10_12_18/0.92)_0%,rgb(10_12_18/0.5)_60%,rgb(10_12_18/0.1)_100%)]" />
      <div className="relative flex flex-col gap-3 p-hero">
        <p className="font-mono text-xs tracking-label text-accent uppercase">It&apos;s a match</p>
        <h2 id="match" className="font-display text-display-md leading-display font-extrabold tracking-display text-balance">
          {item.title}
        </h2>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <Link
            href={titleHref(item)}
            className="flex min-h-12 items-center rounded-full bg-fg px-6 font-semibold text-bg transition-transform hover:scale-103 active:scale-95"
          >
            Where to watch it →
          </Link>
          {more > 0 && (
            <span className="text-fg-soft">
              and {more} more {more === 1 ? "match" : "matches"} below
            </span>
          )}
        </div>
      </div>
    </section>
  );
}

function people(members: RoomMember[]) {
  const names = members.map((m) => m.name);
  if (names.length <= 2) return names.join(" and ");
  return `${names.slice(0, 2).join(", ")} and ${names.length - 2} more`;
}

function Members({ members, total }: { members: RoomMember[]; total: number }) {
  return (
    <ul className="flex flex-wrap gap-2" aria-label="People voting">
      {members.map((member) => (
        <li
          key={member.id}
          className={`rounded-full border px-3.5 py-1 font-mono text-xs ${
            member.isYou ? "border-accent text-fg" : "border-line-strong bg-surface text-fg-soft"
          }`}
        >
          {member.isYou ? `${member.name} (you)` : member.name} · {member.voted}/{total}
        </li>
      ))}
    </ul>
  );
}

function Notice({ title, body }: { title: string; body: string }) {
  return (
    <section className="flex flex-col items-start gap-4 py-10">
      <h1 className="font-display text-display-md leading-none font-extrabold tracking-display">{title}</h1>
      <p className="text-muted">{body}</p>
      <Link href="/watchlist" className="flex min-h-12 items-center rounded-full bg-fg px-6 font-semibold text-bg transition-transform hover:scale-103 active:scale-95">
        Go to my list
      </Link>
    </section>
  );
}

/** "2 of you have seen it" on matches, so a group knows when it's a rewatch for some. */
function seenBadges(counts: Record<string, number>) {
  return Object.fromEntries(
    Object.entries(counts).map(([key, count]) => [
      key,
      <span key={key} className="absolute top-2.5 left-2.5 rounded-full bg-bg/75 px-2.5 py-1 text-xs font-medium backdrop-blur-sm">
        {count} of you {count === 1 ? "has" : "have"} seen it
      </span>,
    ]),
  );
}
