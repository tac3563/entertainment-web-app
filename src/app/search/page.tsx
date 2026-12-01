import type { Metadata } from "next";
import { Suspense } from "react";
import { MediaGrid, MediaGridSkeleton, Section } from "@/components/media-grid";
import { PeopleGrid } from "@/components/person-card";
import { serviceBadges } from "@/components/service-badge";
import { readQuery } from "@/lib/read-query";
import { searchMedia } from "@/lib/tmdb";

export const metadata: Metadata = { title: "Search" };

const MAX_PEOPLE = 6;

export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <Suspense
      fallback={
        <Section id="search-results" as="h1" title="Searching…">
          <MediaGridSkeleton />
        </Section>
      }
    >
      <Results searchParams={searchParams} />
    </Suspense>
  );
}

async function Results({ searchParams }: Pick<PageProps<"/search">, "searchParams">) {
  const query = readQuery(await searchParams);

  if (!query) {
    return (
      <Section id="search-results" as="h1" title="Search">
        <p className="text-muted">Type a film, TV series or person in the search box above.</p>
      </Section>
    );
  }

  const results = await searchMedia(query);
  const { titles, personFirst } = results;
  const people = results.people.slice(0, MAX_PEOPLE);
  const count = [
    `${titles.length} ${titles.length === 1 ? "title" : "titles"}`,
    people.length > 0 && `${people.length} ${people.length === 1 ? "person" : "people"}`,
  ]
    .filter(Boolean)
    .join(", ");

  const titleSection = (
    <Section key="titles" id="search-titles" title="Films and series">
      <MediaGrid
        items={titles}
        badges={serviceBadges(titles)}
        empty={`No films or TV series match “${query}”. Try a shorter or different spelling.`}
      />
    </Section>
  );
  const peopleSection = people.length > 0 && (
    <Section key="people" id="search-people" title="People">
      <PeopleGrid people={people} />
    </Section>
  );

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-[clamp(32px,4vw,48px)] leading-tight font-bold tracking-[-0.03em] text-balance">
          Results for &ldquo;{query}&rdquo;
        </h1>
        <p className="font-mono text-xs text-muted">{count}</p>
      </div>
      {/* TMDb's best match leads: people first for a search like "nolan". */}
      {personFirst ? [peopleSection, titleSection] : [titleSection, peopleSection]}
    </div>
  );
}
