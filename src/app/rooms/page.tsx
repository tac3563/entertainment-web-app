import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AddList } from "@/components/list-view";
import { VoteFromMyList } from "@/components/vote-from-my-list";
import { site } from "@/config/site";
import { getMyRooms, type MyRoom } from "@/lib/rooms";

export const metadata: Metadata = {
  title: site.rooms.nav,
  description: "Can't decide what to watch? Start a room, send the link, and everyone votes yes or no. You see what you all agree on.",
};

const STEPS = [
  { title: "Start a room", body: "From your list, or from everyone's lists side by side." },
  { title: "Send the link", body: "People join with just a name. No app, no account." },
  { title: "Vote yes or no", body: "You only see what you agree on, then where to watch it." },
];

export default function RoomsPage() {
  return (
    <div className="flex flex-col gap-16">
      <section aria-labelledby="my-rooms" className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h1 id="my-rooms" className="font-display text-display-lg leading-none font-extrabold tracking-display">
            {site.rooms.nav}
          </h1>
          <p className="text-fg-soft">Rooms you&apos;re voting in. They close two days after they start.</p>
        </div>
        <Suspense fallback={<RoomListSkeleton />}>
          <RoomList />
        </Suspense>
      </section>

      <section aria-labelledby="start-room" className="flex flex-col gap-8">
        <div className="flex max-w-[720px] flex-col gap-3">
          <p className="font-mono text-xs tracking-label text-accent uppercase">For friends, family, partners, housemates</p>
          <h2 id="start-room" className="font-display text-display-md leading-display font-extrabold tracking-display text-balance">
            Can&apos;t decide? Start a room and vote on it.
          </h2>
        </div>
        <ol className="grid gap-3 sm:grid-cols-3">
          {STEPS.map((step, i) => (
            <li key={step.title} className="flex gap-4 rounded-3xl border border-line bg-surface p-5">
              <span className="grid size-9 flex-none place-items-center rounded-full bg-accent font-mono text-sm font-semibold text-bg">
                {i + 1}
              </span>
              <span className="flex flex-col gap-1">
                <span className="font-semibold">{step.title}</span>
                <span className="text-sm text-fg-soft">{step.body}</span>
              </span>
            </li>
          ))}
        </ol>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <VoteFromMyList />
          <div className="flex flex-col gap-4 rounded-3xl border border-line bg-surface p-panel">
            <div className="flex flex-col gap-1.5">
              <h3 className="font-display text-2xl font-bold tracking-heading">Add a friend&apos;s list</h3>
              <p className="text-fg-soft">
                Paste a list link someone sent you. You&apos;ll see what you both want, then start a room from there.
              </p>
            </div>
            <AddList lists={[]} placeholder="Paste their list link" />
          </div>
        </div>
      </section>
    </div>
  );
}

async function loadRooms(): Promise<MyRoom[] | null> {
  await connection();
  try {
    return await getMyRooms();
  } catch {
    // No database (or it's down): null, so the list says so and the rest of the page still works.
    return null;
  }
}

async function RoomList() {
  const rooms = await loadRooms();

  if (rooms === null) {
    return <p className="rounded-2xl border border-dashed border-line-strong p-6 text-muted">Rooms aren&apos;t available right now.</p>;
  }
  if (rooms.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-line-strong p-6 text-muted">{NO_ROOMS}</p>
    );
  }

  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {rooms.map((room) => (
        <li key={room.id}>
          <Link
            href={`/room/${room.id}`}
            className="flex h-full flex-col gap-2 rounded-3xl border border-line bg-surface p-5 transition-[border-color,transform] duration-300 ease-out-expo hover:-translate-y-0.5 hover:border-accent"
          >
            <span className="font-semibold">{room.names.join(", ")}</span>
            <span className="font-mono text-xs text-muted">
              You&apos;ve voted on {room.voted} of {room.titles} · closes in{" "}
              {room.hoursLeft < 24 ? `${room.hoursLeft}h` : `${Math.round(room.hoursLeft / 24)} days`}
            </span>
            <span className="mt-auto pt-2 font-medium text-accent">
              {room.voted < room.titles ? "Carry on voting →" : "See matches →"}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

const NO_ROOMS = "You're not in any rooms yet. Start one below, or open a room link someone sent you.";

// Most visitors aren't in a room, so the placeholder is the "no rooms" notice with its text hidden:
// the same size at every width, so nothing below it moves when the list arrives.
function RoomListSkeleton() {
  return (
    <p aria-busy aria-label="Loading" className="animate-pulse rounded-2xl border border-transparent bg-surface p-6 text-transparent select-none">
      {NO_ROOMS}
    </p>
  );
}
