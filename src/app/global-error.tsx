"use client";

import "./globals.css";

// Replaces the whole document when the root layout itself fails, so it brings its own <html>,
// <body> and styles. The theme's fonts come from the layout, so this falls back to system fonts.
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body className="bg-bg text-fg">
        <title>Something went wrong · Cue</title>
        <main className="site-global-error container-page flex min-h-dvh flex-col items-start justify-center gap-4">
          <p className="font-mono text-xs tracking-label text-accent uppercase">Something went wrong</p>
          <h1 className="font-display text-display-lg leading-none font-extrabold tracking-display">Cue didn&apos;t load</h1>
          <p className="max-w-[52ch] text-fg-soft">It&apos;s usually a blip. Try again in a moment.</p>
          <button
            type="button"
            onClick={retry}
            className="min-h-12 cursor-pointer rounded-full bg-fg px-6 font-semibold text-bg transition-transform hover:scale-103 active:scale-95"
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
