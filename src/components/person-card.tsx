import Link from "next/link";
import { TmdbProfile } from "@/components/tmdb-image";
import { personHref, type PersonSummary } from "@/types/media";

/** A person in search results: portrait, name, and what they're known for. */
export function PersonCard({ person }: { person: PersonSummary }) {
  const detail = [person.department, person.knownFor.join(", ")].filter(Boolean).join(" · ");

  return (
    <article className="group relative flex items-center gap-4 rounded-2xl border border-line bg-surface p-3 transition-colors duration-300 hover:border-line-strong">
      <div className="relative aspect-square w-16 flex-none overflow-hidden rounded-full">
        <TmdbProfile path={person.profilePath} alt="" sizes="64px" />
      </div>
      <div className="flex min-w-0 flex-col gap-1">
        <h3 className="font-semibold">
          {/* The link's ::after covers the whole card. */}
          <Link href={personHref(person)} transitionTypes={["page"]} className="after:absolute after:inset-0 after:content-['']">
            {person.name}
          </Link>
        </h3>
        {detail && <p className="line-clamp-2 text-[13px] text-muted">{detail}</p>}
      </div>
    </article>
  );
}

/** People matching a search, in a grid of compact cards. */
export function PeopleGrid({ people }: { people: PersonSummary[] }) {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(260px,100%),1fr))] gap-3">
      {people.map((person) => (
        <li key={person.id} className="animate-fade-in">
          <PersonCard person={person} />
        </li>
      ))}
    </ul>
  );
}
