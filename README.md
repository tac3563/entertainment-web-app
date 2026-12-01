# Cue

See what's trending in film and TV, search everything on TMDb, and keep a list of what to watch next. Built with Next.js 16 and TypeScript.

**Live demo: [entertainment-web-app-delta-jet.vercel.app](https://entertainment-web-app-delta-jet.vercel.app)**

No account needed: everything is open, and your list ("My cue") is saved in your browser. (Accounts are planned, so lists can sync across devices.)

## 🚀 Features

- 🎬 **Trending:** a featured hero you can switch between this week's top titles, a trending rail, and popular films and TV with real ratings and genres.
- 📺 **Where to watch:** every title has its own page (`/movie/[id]`, `/tv/[id]`) showing where to stream, rent or buy it. Your country is detected (falling back to the UK) and can be changed, and the choice is kept in the URL (`?region=`). Availability data from JustWatch via TMDb.
- ▶️ **Trailers:** play the best available trailer (or teaser) from the title page or the home hero, in a player that only loads YouTube once you press play.
- 🧭 **Browse:** everything streaming in your country, filtered to the services you pick (Netflix, Disney+, BBC iPlayer and so on), movies or TV, by genre, movie length, release era and minimum rating, sorted by popular, newest or top rated, with "Load more". Every filter is in the URL, so a view can be shared.
- ✅ **My services:** pick the streaming services you have at `/services`. Browse opens on them, title pages say "On your services: Netflix" and list yours first, cards show an "On Netflix" badge when a title is included with one of yours, and your country is remembered. Saved in cookies so pages render already filtered.
- 🔗 **Share:** a Share button on title pages and the hero opens the phone's share sheet, or copies the link on desktop. A picked country stays in the link, and shared links show a preview image with the backdrop, title, year and rating.
- 📋 **Share your list:** "Share my list" on My cue makes a link with your saved titles in it (no account or database). It opens as a read-only list with your services marked and "Save all", and shows a preview of the titles when shared.
- 🤝 **Compare lists:** open a friend's list and it's set against yours: "You both want to watch" first, then each person's own, with titles on your services leading. Paste in more links to compare a group's lists ("On 3 of 4 lists"), and pass it on with yours added.
- 🗳️ **Rooms** (`/rooms`, "My rooms" in the nav): start a room to vote in from your own list, from a friend's list link, or from a comparison ("Vote on these together"); each gives you a link to send. The rooms you're in are listed there, and the nav shows how many are open. People join with just a name (no account) and can add their own list to the pool. Everyone goes through the titles one card at a time (Yes / No, or the arrow keys), and a match is when everyone, or most of you, says yes. Matches appear for everyone within seconds, with a link to where to watch; if nothing matches, the closest titles show. Rooms close after two days.
- 🔍 **Search:** searches all of TMDb from the header (press `/` anywhere), with results at `/search?q=` so they can be shared.
- 🔖 **My cue:** save titles from any page with one tap. Keep separate lists for different company ("My list", "With Sam", "Family") and pick which one you're using from the dropdown on My cue: one-tap saves, the ✓ on every card and the nav counter all follow it. The ⋯ on any card (or the arrow beside "Add to cue") puts a title on any of your lists. Sharing and starting a room use the list you're on. Stored in `localStorage` and kept in sync across tabs, along with a history of everything you've ever saved. With services saved, cards show which of yours each title is on, and "On my services" narrows a list to what you can watch tonight.
- ⚡ **Fast:** the home page and trending title pages are prerendered and refreshed with `'use cache'`, and anything personal (your services, badges, votes) streams in afterwards. Images come at the right size straight from TMDb's CDN, and motion uses only transform and opacity, respecting reduced-motion settings.

## 🧱 Tech Stack

| Tool                       | Purpose                                         |
| -------------------------- | ----------------------------------------------- |
| Next.js 16 (App Router)    | Routing, server rendering, Cache Components     |
| React 19                   | UI                                              |
| TypeScript                 | Type safety                                     |
| Tailwind CSS 4             | Styling                                         |
| TMDb API                   | Movie and TV data (fetched server-side only)    |
| Neon Postgres + Drizzle    | Group voting rooms (rooms, members, votes)      |
| Zod                        | Checks every TMDb response at runtime           |

## 🏗️ Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI["Client components<br/>(save buttons, search box,<br/>vote deck, picker)"]
    LS[("localStorage<br/>My cue")]
    CK[("Cookies<br/>services, country, guest id")]
  end

  subgraph Vercel["Next.js on Vercel"]
    RSC["Server Components<br/>'use cache' + cacheLife"]
    SF["Server Functions<br/>save services, rooms, votes"]
    RH["Route Handlers<br/>/api/my-streaming, OG images"]
  end

  TMDB["TMDb API<br/>titles, search, discover,<br/>JustWatch availability"]
  DB[("Neon Postgres<br/>rooms, members, votes")]

  UI <--> LS
  UI -- "page requests" --> RSC
  UI -- "form actions" --> SF
  UI -- "badges for saved titles" --> RH
  CK -.-> RSC
  SF -.-> CK
  RSC -- "fetch, checked with Zod" --> TMDB
  RH --> TMDB
  RSC -- Drizzle --> DB
  SF -- Drizzle --> DB
```

- **Pages are server-rendered from cached TMDb data.** Trending, popular and title details are fetched with a server-only key, checked with Zod, and cached with `'use cache'` (hourly for lists, daily for title details). Prerendered shells stream in the personal parts (your services' badges, room counts) behind `<Suspense>`.
- **Your list stays in your browser.** My cue is in `localStorage`, so it needs no account. Lists that render in the browser get their "On Netflix" badges from a small cached route handler.
- **Preferences are cookies,** so the server can render Browse and title pages already filtered to your services and country.
- **Rooms are the only database use:** Neon Postgres through Drizzle, with people known by an anonymous guest id in a cookie. Votes are Server Functions; the room page polls with `refresh()`.

## 📦 Getting Started

1. Clone the repo:

   ```bash
   git clone git@github.com:tac3563/entertainment-web-app.git
   cd entertainment-web-app
   ```

2. Copy `.env.example` to `.env.local` and add your TMDb API key.

3. For group voting rooms, add a Postgres `DATABASE_URL` (Neon's pooled connection string; on Vercel the Neon integration sets it), then create the tables:

   ```bash
   npm run db:migrate
   ```

   Everything else works without a database.

4. Install and run:

   ```bash
   npm install
   npm run dev
   ```

| Command             | Purpose                                  |
| ------------------- | ---------------------------------------- |
| `npm run dev`       | Dev server on :3000                      |
| `npm run build`     | Production build (needs `TMDB_API_KEY`)  |
| `npm run start`     | Serve the production build               |
| `npm run lint`      | ESLint                                   |
| `npm run typecheck` | Route types, then `tsc --noEmit`         |
| `npm test`          | Unit tests (Vitest)                      |
| `npm run test:e2e`  | Smoke tests (Playwright) on a production build; run `npm run build` first |
| `npm run db:generate` | New migration from `src/db/schema.ts`  |
| `npm run db:migrate`  | Apply migrations to `DATABASE_URL`     |
| `npm run db:studio`   | Browse the database (Drizzle Studio)   |

## 🗂️ Structure

```
src/
  app/          routes: /, /browse, /movie/[id], /tv/[id], /search, /watchlist, /services, /list, /rooms, /room/[id], plus layout, error and 404
  components/   UI; only interactive pieces (hero switcher, tabs, search, save buttons) are client components
  config/       site.ts: product name, nav and watchlist copy (rename the product here)
  hooks/        use-watchlist.ts (localStorage-backed list)
  lib/          tmdb.ts (server-only, cached), query helper
  styles/       theme.css: Midnight design tokens (colours, fonts, motion)
  types/        MediaItem
```

## 🛠️ Future Plans

- Optional accounts (no password: a passkey or an email link), so lists sync across devices.
- Rooms: a ranked top 3 for a shortlist, a "seen it, would rewatch" soft yes, and decks built from the services everyone in the room has.
- A light theme.

---

This product uses the TMDb API but is not endorsed or certified by TMDb.
