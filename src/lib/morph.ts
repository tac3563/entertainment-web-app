// The card → title page morph: the tapped card's image and the title page's hero are a shared pair
// of <ViewTransition>s with the same name, so the browser animates one into the other.

/** Shared by the tapped card and the title page hero. */
export function morphName(key: string) {
  return `title-${key}`;
}

/** The view transition class on the pair, so the CSS can style just this morph. */
export const MORPH_CLASS = "title-morph";
