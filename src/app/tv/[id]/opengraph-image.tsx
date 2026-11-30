import { titleImage } from "@/lib/og";

export const alt = "A TV series on Cue, with its trailer and where to watch it";
export const size = { width: 1200, height: 630 };
export const contentType = "image/jpeg";

export default function Image({ params }: { params: Promise<{ id: string }> }) {
  return titleImage("tv", params);
}
