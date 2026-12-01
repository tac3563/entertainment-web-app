// Working name. Rename the product here; the watchlist copy follows it.
export const site = {
  name: "cue",
  title: "Cue",
  description: "Decide what to watch on the services you already have, on your own or together. Send a link, vote yes or no, and see what you all agree on.",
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
