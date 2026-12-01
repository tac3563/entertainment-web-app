"use client";

import Link from "next/link";

// Shown when a page fails to render: TMDb or the database didn't answer, or something broke. The
// header and nav stay, so there's always a way on.
export default function Error({ retry }: { error: unknown; retry: () => void }) {
  return (
    <section className="site-error flex flex-col items-start gap-4 py-10">
      <p className="font-mono text-xs tracking-label text-accent uppercase">Something went wrong</p>
      <h1 className="font-display text-display-lg leading-none font-extrabold tracking-display">This page didn&apos;t load</h1>
      <p className="max-w-[52ch] text-fg-soft">
        It&apos;s usually a blip, either with the film data or on our side. Try again, or head back home.
      </p>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={retry}
          className="min-h-12 cursor-pointer rounded-full bg-fg px-6 font-semibold text-bg transition-transform hover:scale-103 active:scale-95"
        >
          Try again
        </button>
        <Link
          href="/"
          className="flex min-h-12 items-center rounded-full border border-line-strong px-6 font-semibold transition-[transform,border-color] hover:scale-103 hover:border-fg/40 active:scale-95"
        >
          Back to home
        </Link>
      </div>
    </section>
  );
}
