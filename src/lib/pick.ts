import { TYPES, type BrowseType } from "@/lib/browse";
import type { MediaKind } from "@/types/media";

// "Pick something for me": a mood and a type in the URL (`/pick?mood=light&type=movie`), so a
// pick can be shared or bookmarked. Each mood is a set of TMDb genres, per kind.

export const MOODS = [
  { id: "any", label: "Surprise me", blurb: "Anything good", movie: [], tv: [] },
  { id: "light", label: "Something light", blurb: "Comedy, animation, family", movie: [35, 16, 10751], tv: [35, 16, 10751] },
  { id: "gripping", label: "Edge of my seat", blurb: "Thrillers, action, crime", movie: [53, 28, 80], tv: [10759, 80] },
  { id: "feelings", label: "Big feelings", blurb: "Drama and romance", movie: [18, 10749], tv: [18] },
  { id: "mind", label: "Mind-bending", blurb: "Sci-fi, fantasy, mystery", movie: [878, 14, 9648], tv: [10765, 9648] },
  { id: "scary", label: "Scare me", blurb: "Horror", movie: [27], tv: [] },
  { id: "true", label: "Something true", blurb: "Documentaries", movie: [99], tv: [99] },
] as const satisfies readonly ({ id: string; label: string; blurb: string } & Record<MediaKind, readonly number[]>)[];

export type MoodId = (typeof MOODS)[number]["id"];
export type Mood = (typeof MOODS)[number];

/** Quality floor: picks are well rated by enough people. */
export const PICK_MIN_RATING = 6.5;

export type PickState = { mood: MoodId | null; type: BrowseType };

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function parsePick(params: SearchParams): PickState {
  const mood = first(params.mood);
  const type = first(params.type);
  return {
    mood: MOODS.find((m) => m.id === mood)?.id ?? null,
    type: TYPES.find((t) => t.id === type)?.id ?? "all",
  };
}

export function pickHref(state: PickState, changes: Partial<PickState> = {}): string {
  const next = { ...state, ...changes };
  const params = new URLSearchParams();
  if (next.mood) params.set("mood", next.mood);
  if (next.type !== "all") params.set("type", next.type);
  const query = params.toString();
  return query ? `/pick?${query}` : "/pick";
}

/**
 * Which kinds a mood can pick from. A mood with no genres for a kind leaves it out (there's no
 * horror genre for TV), unless the mood has no genres at all ("Surprise me").
 */
export function pickKinds(mood: Mood, type: BrowseType): MediaKind[] {
  const kinds: MediaKind[] = type === "all" ? ["movie", "tv"] : [type];
  const surprise = mood.movie.length === 0 && mood.tv.length === 0;
  return surprise ? kinds : kinds.filter((kind) => mood[kind].length > 0);
}
