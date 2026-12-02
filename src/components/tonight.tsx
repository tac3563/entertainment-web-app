import Link from "next/link";
import { StartVote } from "@/components/start-vote";

/** The home page's opening: the job Cue does, with one way in for a group and one for one person. */
export function Tonight() {
  return (
    <section aria-label="What are we watching tonight?" className="home-tonight flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
      <div className="flex max-w-[720px] flex-col gap-3">
        <p className="font-mono text-xs tracking-label text-accent uppercase">On your own or all together</p>
        <h1 className="font-display text-display-lg leading-display font-extrabold tracking-display text-balance">
          What are we watching tonight?
        </h1>
        <p className="max-w-[52ch] text-fg-soft">
          Send a link, everyone swipes yes or no, and you see what you all agree on. No app, no account. On your own? Cue can
          pick one for you.
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <StartVote
          popular
          label="Pick together"
          buttonClassName="flex min-h-12 cursor-pointer items-center rounded-full bg-accent px-6 font-semibold text-bg transition-transform duration-200 ease-out-expo hover:scale-103 active:scale-95"
        />
        <Link
          href="/pick"
          className="flex min-h-12 items-center rounded-full border border-line-strong px-6 font-semibold transition-[transform,border-color] duration-300 ease-out-expo hover:scale-103 hover:border-fg/40 active:scale-95"
        >
          Pick for me
        </Link>
      </div>
    </section>
  );
}
