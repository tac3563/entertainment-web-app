import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AddList } from "@/components/list-view";
import { VoteFromMyList } from "@/components/vote-from-my-list";
import { site } from "@/config/site";
import { getMyRooms } from "@/lib/rooms";

export const metadata: Metadata = {
  title: site.vote.nav,
  description: "Can't decide what to watch? Everyone votes yes or no in their browser, and you see what you all agree on.",
};

const STEPS = [
  { title: "Start a vote", body: "From your list, or from everyone's lists side by side." },
  { title: "Send the link", body: "People join with just a name. No app, no account." },
  { title: "Swipe yes or no", body: "You only see what you agree on, then where to watch it." },
];

export default function VotePage() {
  return (
    <div className="flex flex-col gap-14">
      <section aria-labelledby="vote" className="flex flex-col gap-8">
        <div className="flex max-w-[720px] flex-col gap-3">
          <p className="font-mono text-xs tracking-[0.1em] text-accent uppercase">For friends, family, partners, housemates</p>
          <h1 id="vote" className="font-display text-[clamp(44px,6vw,80px)] leading-[0.95] font-extrabold tracking-[-0.045em] text-balance">
            Can&apos;t decide? Vote on it together.
          </h1>
        </div>
        <ol className="grid gap-3 sm:grid-cols-3">
          {STEPS.map((step, i) => (
            <li key={step.title} className="flex gap-4 rounded-3xl border border-line bg-surface p-5">
              <span className="grid size-9 flex-none place-items-center rounded-full bg-accent font-mono text-sm font-semibold text-bg">
                {i + 1}
              </span>
              <span className="flex flex-col gap-1">
                <span className="font-semibold">{step.title}</span>
                <span className="text-[14px] text-fg-soft">{step.body}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <VoteFromMyList />
        <div className="flex flex-col gap-4 rounded-3xl border border-line bg-surface p-[clamp(20px,3vw,28px)]">
          <div className="flex flex-col gap-1.5">
            <h2 className="font-display text-2xl font-bold tracking-[-0.03em]">Add a friend&apos;s list</h2>
            <p className="text-fg-soft">
              Paste a list link someone sent you. You&apos;ll see what you both want, then start a vote from there.
            </p>
          </div>
          <AddList lists={[]} placeholder="Paste their list link" />
        </div>
      </div>

      <Suspense fallback={null}>
        <YourRooms />
      </Suspense>
    </div>
  );
}

async function YourRooms() {
  await connection();
  let rooms: Awaited<ReturnType<typeof getMyRooms>> = [];
  try {
    rooms = await getMyRooms();
  } catch {
    // No database (or it's down): the rest of the page still works.
    return null;
  }
  if (rooms.length === 0) return null;

  return (
    <section aria-labelledby="your-rooms" className="flex flex-col gap-5">
      <h2 id="your-rooms" className="font-display text-[32px] leading-tight font-bold tracking-[-0.03em]">
        Your votes
      </h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {rooms.map((room) => {
          const { hoursLeft } = room;
          return (
            <li key={room.id}>
              <Link
                href={`/room/${room.id}`}
                className="flex h-full flex-col gap-2 rounded-3xl border border-line bg-surface p-5 transition-[border-color,transform] duration-300 ease-out-expo hover:-translate-y-0.5 hover:border-accent"
              >
                <span className="font-semibold">{room.names.join(", ")}</span>
                <span className="font-mono text-xs text-muted">
                  You&apos;ve voted on {room.voted} of {room.titles} · closes in {hoursLeft < 24 ? `${hoursLeft}h` : `${Math.round(hoursLeft / 24)} days`}
                </span>
                <span className="mt-auto pt-2 font-medium text-accent">
                  {room.voted < room.titles ? "Carry on voting →" : "See matches →"}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
