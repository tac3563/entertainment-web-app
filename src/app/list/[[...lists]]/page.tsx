import type { Metadata } from "next";
import Link from "next/link";
import { ListView } from "@/components/list-view";
import { MediaGrid, Section } from "@/components/media-grid";
import { decodeSegment, encodeList, listTitle, parseLists, type SharedList } from "@/lib/shared-lists";
import { getMediaItem } from "@/lib/tmdb";

type Props = PageProps<"/list/[[...lists]]">;

/** The lists in the path, one segment each. */
async function loadLists(params: Props["params"]): Promise<SharedList[]> {
  const { lists } = await params;
  return parseLists((lists ?? []).map(decodeSegment));
}

/**
 * Lists are in the path rather than the query string, so each list page renders without a Suspense
 * boundary: no waiting for React's batched reveal, and once rendered it's cached like a title page.
 * Every possible list can't be listed here; `/list` on its own (the empty state) stands in for them.
 */
export function generateStaticParams() {
  return [{ lists: [] }];
}

function describe(lists: SharedList[]) {
  const count = lists.reduce((sum, list) => sum + list.titles.length, 0);
  return `${count} ${count === 1 ? "film or series" : "films and series"} to watch, with where they're streaming.`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lists = await loadLists(params);
  if (lists.length === 0) return { title: "Shared list" };

  const title = lists.length === 1 ? listTitle(lists[0].name) : "Shared lists";
  // Rebuilt from the parsed lists, so junk in the link doesn't end up in the image URL.
  const query = new URLSearchParams();
  for (const list of lists) query.append("l", encodeList(list.name, list.titles.map((t) => t.key)));
  return {
    title,
    description: describe(lists),
    // The preview image needs the list, which only the URL has, so it's a route that reads `l`.
    openGraph: {
      title,
      description: describe(lists),
      images: [{ url: `/list/image?${query}`, width: 1200, height: 630, alt: `${title} on Cue` }],
    },
    twitter: { card: "summary_large_image", title, description: describe(lists) },
  };
}

export default async function ListPage({ params }: Props) {
  const lists = await loadLists(params);

  // Each title is cached for a day, so a list that's shared around only costs lookups once.
  const resolved = await Promise.all(
    lists.map(async (list) => ({
      name: list.name,
      items: (await Promise.all(list.titles.map((t) => getMediaItem(t.kind, t.id)))).filter((item) => item !== null),
    })),
  );
  const nonEmpty = resolved.filter((list) => list.items.length > 0);

  if (nonEmpty.length === 0) {
    return (
      <Section id="list" as="h1" title="Shared list">
        <MediaGrid
          items={[]}
          empty={
            <>
              This list link is empty or has been cut short. Ask for the link again, or{" "}
              <Link href="/browse" className="link-inline">
                browse what&apos;s streaming
              </Link>
              .
            </>
          }
        />
      </Section>
    );
  }

  return <ListView lists={nonEmpty} />;
}
