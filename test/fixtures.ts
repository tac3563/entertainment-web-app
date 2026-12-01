import { addToList, emptyLibrary, type Library } from "@/lib/my-lists";
import type { MediaItem } from "@/types/media";

/** A minimal title, enough for lists and rooms. */
export function title(id: number): MediaItem {
  return { key: `movie-${id}`, id, kind: "movie", title: `Film ${id}`, year: 2020, rating: null, genre: null, overview: "", backdropPath: null };
}

/** A library with these films on its first list. */
export function libraryWith(...ids: number[]): Library {
  return addToList(emptyLibrary(), ids.map(title));
}

export function keysOf(library: Library): string[] {
  return Object.keys(library.items).sort();
}
