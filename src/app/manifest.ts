import type { MetadataRoute } from "next";
import { site } from "@/config/site";

// Makes Cue installable: add it to the home screen and it opens like an app, without browser chrome.
// No service worker or offline mode: everything in Cue needs live data.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: site.title,
    short_name: site.title,
    description: site.description,
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#0a0c12",
    theme_color: "#0a0c12",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Pick something for me", short_name: "Pick", url: "/pick" },
      { name: site.watchlist.nav, url: site.watchlist.href },
    ],
  };
}
