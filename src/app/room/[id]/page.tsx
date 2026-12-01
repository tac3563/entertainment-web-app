import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { JoinRoom } from "@/components/join-room";
import { MediaGrid, MediaGridSkeleton, Section } from "@/components/media-grid";
import { ShareButton } from "@/components/share-button";
import { getRoom, type RoomMember, type RoomView } from "@/lib/rooms";
import { getMediaItem } from "@/lib/tmdb";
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

  const items = (
    await Promise.all(
      view.keys.map((key) => {
        const title = parseTitleKey(key);
        return title ? getMediaItem(title.kind, title.id) : null;
      }),
    )
  ).filter((item) => item !== null);

  if (!view.you) {
    const starter = view.members[0]?.name;
    return (
      <section aria-labelledby="room" className="flex flex-col items-start gap-6">
        <div className="flex flex-col gap-2">
          <p className="font-mono text-xs tracking-[0.1em] text-accent uppercase">You&apos;re invited</p>
          <h1 id="room" className="font-display text-[clamp(40px,5vw,64px)] leading-none font-extrabold tracking-[-0.045em] text-balance">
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
          <h1 id="room" className="font-display text-[clamp(40px,5vw,64px)] leading-none font-extrabold tracking-[-0.045em]">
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
          className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-fg px-5 font-semibold text-bg transition-transform duration-200 ease-out-expo hover:scale-[1.03] active:scale-95"
        />
      </div>
      <Section id="pool" title="Up for the vote">
        <MediaGrid items={items} />
      </Section>
    </div>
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
      <h1 className="font-display text-[clamp(36px,4.5vw,56px)] leading-none font-extrabold tracking-[-0.045em]">{title}</h1>
      <p className="text-muted">{body}</p>
      <Link href="/watchlist" className="flex min-h-12 items-center rounded-full bg-fg px-6 font-semibold text-bg transition-transform hover:scale-[1.03] active:scale-95">
        Go to my list
      </Link>
    </section>
  );
}
