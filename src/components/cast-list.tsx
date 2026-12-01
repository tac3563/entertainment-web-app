import Link from "next/link";
import { TmdbProfile } from "@/components/tmdb-image";
import { personHref, type CastMember } from "@/types/media";

/** Top-billed cast in a row that scrolls sideways, each linking to their page. */
export function CastList({ cast }: { cast: CastMember[] }) {
  return (
    <ul className="-mx-1 flex snap-x gap-4 overflow-x-auto px-1 pb-3">
      {cast.map((member) => (
        <li key={member.id} className="w-28 flex-none snap-start">
          <Link href={personHref(member)} transitionTypes={["page"]} className="group flex flex-col gap-2.5">
            <span className="relative block aspect-square overflow-hidden rounded-full bg-raised">
              <TmdbProfile
                path={member.profilePath}
                alt=""
                sizes="112px"
                className="transition-transform duration-500 ease-out-expo group-hover:scale-105"
              />
            </span>
            <span className="flex flex-col gap-0.5 text-center">
              <span className="text-sm font-semibold group-hover:text-accent-soft">{member.name}</span>
              {member.character && <span className="line-clamp-2 text-[13px] text-muted">{member.character}</span>}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
