# Cue

Decide what to watch on the streaming services you already have, on your own or together. Send a link to whoever you're watching with, vote yes or no in the browser, and see what you all agree on and where to watch it. No app to install and no account. Built with Next.js 16 and TypeScript.

**Live: [cue.tomcoxdev.co.uk](https://cue.tomcoxdev.co.uk)** · Case study: [tomcoxdev.co.uk/projects/cue](https://tomcoxdev.co.uk/projects/cue)

## 🚀 Features

Every feature answers one of four questions: what's worth watching, can we watch it, will it suit tonight, and can we agree on it.

### Deciding together

- 🗳️ **Rooms** (`/rooms`): start a room from your list, a friend's list, a comparison of several lists, or Browse, and send the link. People join with just a name and can add their own list to the pool. Everyone swipes through the titles one card at a time (or uses the buttons or arrow keys): yes, no, "seen it, would watch again", and one veto each. A match is when everyone, or most of you, says yes. Votes stay private: only matches are shown, never who said no. Matches appear for everyone within seconds, with where to watch them. With several matches, everyone ranks a top 3 and a spin settles ties. If nothing matches, the closest titles show. Rooms close after two days.
- 📺 **What everyone can watch:** a room shows the services all its members have, and can fill the deck with popular titles on them.
- 📋 **Share and compare lists:** "Share my list" makes a link with your titles in it. Opening a friend's link sets it against yours, "You both want to watch" first. Paste in more links to compare a group ("On 3 of 4 lists").

### Finding something

- 🎬 **Home:** a featured hero, trending this week, new on your services, "Because you saved…" and popular titles.
- 🎲 **Pick for me** (`/pick`): choose a mood and get one title on your services, skipping anything you've saved, watched or said "Not for me" to. "Pick again" draws from the same pool.
- 🧭 **Browse** (`/browse`): everything streaming in your country, filtered by your services, type, genre, length, era and minimum rating, and sorted by popular, newest or top rated. Every filter is in the URL, so any view can be shared.
- 🔍 **Search:** films, series and people from the header (press `/` or ⌘K), with filters and results at `/search?q=`.
- 🎞️ **Title pages** (`/movie/[id]`, `/tv/[id]`): where to stream, rent or buy it in your country, the trailer, age rating, how long a series is, "Finishes at 22:15", cast and similar titles. Person pages list what someone is known for.

### Your lists and services

- ✅ **My services** (`/services`): pick the services you have. Browse opens on them, title pages lead with them, and cards show "On Netflix" badges.
- 🔖 **My cue:** several lists ("My list", "With Sam", "Family"), watched titles with your rating, "Not for me", sorting, and an "On my services" filter.
- 💾 **Saved without an account:** lists live in your browser and sync in the background to the server, so Safari clearing its storage can't lose them.
- 📱 **Use on another device:** a one-time link or QR code makes another device share your lists and rooms.

## 🧱 Tech Stack

| Tool                    | Purpose                                                        |
| ----------------------- | -------------------------------------------------------------- |
| Next.js 16 (App Router) | Routing, server rendering, Cache Components                    |
| React 19                | UI                                                             |
| TypeScript              | Type safety                                                    |
| Tailwind CSS 4          | Styling                                                        |
| TMDb API                | Movie and TV data and JustWatch availability (server-side only) |
| Neon Postgres + Drizzle | Rooms, saved lists, device links and rate limits               |
| Zod                     | Checks every TMDb response at runtime                          |
| Vitest and Playwright   | Unit, database, smoke, room and axe accessibility tests in CI  |

## 🏗️ Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI["Client components<br/>(save buttons, search,<br/>vote deck, picker)"]
    LS[("localStorage<br/>working copy of lists")]
    CK[("Cookies<br/>services, country, guest id")]
  end

  subgraph Vercel["Next.js on Vercel"]
    RSC["Server Components<br/>'use cache' + cacheLife"]
    SF["Server Functions<br/>services, rooms, votes,<br/>device links"]
    RH["Route Handlers<br/>/api/library, /api/my-streaming,<br/>OG images"]
  end

  TMDB["TMDb API<br/>titles, search, discover,<br/>JustWatch availability"]
  DB[("Neon Postgres<br/>rooms, lists, device links,<br/>rate limits")]

  UI <--> LS
  UI -- "page requests" --> RSC
  UI -- "form actions" --> SF
  UI -- "list sync, badges" --> RH
  CK -.-> RSC
  SF -.-> CK
  RSC -- "fetch, checked with Zod" --> TMDB
  RH --> TMDB
  RSC -- Drizzle --> DB
  SF -- Drizzle --> DB
  RH -- Drizzle --> DB
```

- **Pages are server-rendered from cached TMDb data.** TMDb is called with a server-only key, every response is checked with Zod, and results are cached with `'use cache'` (hourly for lists, daily for title details). Prerendered pages stream in the personal parts, like your services' badges and room counts, behind `<Suspense>`.
- **People are anonymous guests.** A random guest id in an HTTP-only cookie identifies a browser. Rooms and saved lists hang off it.
- **Lists are local first.** `localStorage` is the working copy, so saving a title never waits on the network. Changes sync to `/api/library` in the background.
- **Rooms live in Postgres.** Votes are Server Functions, and an open room polls with `router.refresh()` every few seconds while the tab is visible.

## 🧭 Design decisions

- **Guests, not accounts.** A sign-up screen would undercut "send a link, start in seconds". The real needs behind accounts were lists that survive Safari clearing storage after 7 days, and the same lists on phone and laptop. Lists saved on the server by guest id and a one-time device link cover both.
- **Local-first sync with a three-way merge.** Saves are compare-and-swap on a revision. A save made from an out-of-date copy is refused and handed the current one. The browser then merges using the last copy both sides agreed on, which tells "removed here" from "added on the other device". A final save goes out with `keepalive` as the tab closes, which is why sync uses a route rather than Server Functions.
- **One-time device links.** Opening a link only shows a confirmation, so chat apps fetching a preview can't use it up. Confirming claims it with a single delete-and-return, so two devices can't both use one link.
- **Private votes.** The server only ever sends counts and matches, never anyone else's votes.
- **Polling, not websockets.** A group voting at once needs updates within seconds, not milliseconds. Polling only while the tab is visible needs no extra service.
- **Preferences in cookies.** Your services and country are cookies, so the server renders pages already filtered, with no flash of everything first.
- **Rate limits in Postgres.** Guest ids are free to make, so writes are limited per IP, which is hashed and never stored. The counts live in the database the app already has rather than a new service.
- **Migrations run with production and staging deploys.** Vercel builds of production and the `staging` branch, each with its own database, apply pending migrations before building. They use Neon's direct connection and a Postgres advisory lock, so two deploys at once take turns. If a migration fails, the deploy stops. PR previews never migrate, so a PR's migrations can't reach a database before it's merged. The old deployment serves while the new one builds, so each migration must work with the code before it: add first, remove in a later deploy.

## 📦 Getting Started

1. Clone the repo:

   ```bash
   git clone git@github.com:tac3563/entertainment-web-app.git
   cd entertainment-web-app
   ```

2. Copy `.env.example` to `.env.local` and add your TMDb API key.

3. For rooms, saved lists and device links, add a Postgres `DATABASE_URL` (Neon's pooled connection string; on Vercel the Neon integration sets it), then create the tables:

   ```bash
   npm run db:migrate
   ```

   Everything else works without a database.

4. Install and run:

   ```bash
   npm install
   npm run dev
   ```

| Command               | Purpose                                                                    |
| --------------------- | -------------------------------------------------------------------------- |
| `npm run dev`         | Dev server on :3000                                                        |
| `npm run build`       | Production build (needs `TMDB_API_KEY`); on Vercel production and staging, applies pending migrations first |
| `npm run start`       | Serve the production build                                                 |
| `npm run lint`        | ESLint                                                                     |
| `npm run typecheck`   | Route types, then `tsc --noEmit`                                           |
| `npm test`            | Unit tests (Vitest)                                                        |
| `npm run test:db`     | Database tests (Vitest) against a throwaway Postgres in `TEST_DATABASE_URL`; they empty its tables |
| `npm run test:e2e`    | Smoke, accessibility and two-browser room tests (Playwright) on a production build; run `npm run build` first. The room test needs `DATABASE_URL` |
| `npm run db:generate` | New migration from `src/db/schema.ts`                                      |
| `npm run db:migrate`  | Apply migrations to `DATABASE_URL`                                         |
| `npm run db:studio`   | Browse the database (Drizzle Studio)                                       |

## 🗂️ Structure

```
src/
  app/          routes and their Server Functions (room/actions.ts, link/actions.ts, services/actions.ts),
                route handlers in api/, metadata files, error and 404 pages
  components/   UI; interactive pieces are client components, the rest render on the server
  config/       site.ts: product name, nav and list copy (rename the product here)
  db/           Drizzle schema and the lazily connected Postgres pool
  hooks/        client hooks: lists (use-watchlist), badges, swipes, disclosures
  lib/          server and shared logic: TMDb client and schemas, rooms, list sync and merge,
                device links, rate limits, browse and pick rules (with *.test.ts beside them)
  styles/       theme.css: Midnight design tokens (colours, fonts, type scale, spacing, radii, motion)
  types/        MediaItem and friends
drizzle/        versioned SQL migrations
e2e/            Playwright smoke and accessibility tests
scripts/        migrate-on-deploy.mjs, run before production and staging builds
```

## 🛠️ Future Plans

- Alerts when a title on your list arrives on one of your services, with an optional email (the only thing that would ever ask for one).

---

This product uses the TMDb API but is not endorsed or certified by TMDb.
