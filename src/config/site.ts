// Working name. Rename the product here; the watchlist copy follows it.
export const site = {
  name: "cue",
  title: "Cue",
  description: "See what's trending in film and TV, search everything on TMDb, and keep a list of what to watch next.",
  nav: [
    { href: "/", label: "Home" },
    { href: "/browse", label: "Browse" },
    { href: "/pick", label: "Pick for me" },
  ],
  /** Where-to-watch country when the visitor's can't be detected. ISO 3166-1 code. */
  defaultRegion: "GB",
  rooms: {
    href: "/rooms",
    nav: "My rooms",
  },
  services: {
    href: "/services",
    nav: "My services",
  },
  watchlist: {
    href: "/watchlist",
    nav: "My cue",
    add: "Add to cue",
    saved: "In your cue",
  },
} as const;
