import { siteImage } from "@/lib/og";

export const alt = "Cue: what should we watch tonight? Where it's streaming, trailers, and a list for later.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/jpeg";

export default function Image() {
  return siteImage();
}
