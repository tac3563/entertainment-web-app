import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ListView } from "@/components/list-view";
import { MediaGrid, MediaGridSkeleton, Section } from "@/components/media-grid";
import { encodeList, listTitle, parseLists, type SharedList } from "@/lib/shared-lists";
import { getMediaItem } from "@/lib/tmdb";

type Props = PageProps<"/list">;

// Links are /list/Tom:movie-550,tv-1396. proxy.ts rewrites each path segment to an `l` param, so
// every list shares this one page: a page per path would store an ISR entry for every list.
async function loadLists(searchParams: Props["searchParams"]): Promise<SharedList[]> {
  return parseLists((await searchParams).l);
}

function describe(lists: SharedList[]) {
  const count = lists.reduce((sum, list) => sum + list.titles.length, 0);
  return `${count} ${count === 1 ? "film or series" : "films and series"} to watch, with where they're streaming.`;
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const lists = await loadLists(searchParams);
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

export default function ListPage({ searchParams }: Props) {
  return (
    <Suspense
      fallback={
        <Section as="h1" title="Shared list">
          <MediaGridSkeleton count={8} />
        </Section>
      }
    >
      <Lists searchParams={searchParams} />
    </Suspense>
  );
}

async function Lists({ searchParams }: Pick<Props, "searchParams">) {
  const lists = await loadLists(searchParams);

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
      <Section as="h1" title="Shared list">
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
