import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MediaGrid, Section } from "@/components/media-grid";
import { serviceBadges } from "@/components/service-badge";
import { ShareButton } from "@/components/share-button";
import { TmdbProfile } from "@/components/tmdb-image";
import { getPerson, getPopularPeople } from "@/lib/tmdb";
import type { PersonDetails } from "@/types/media";

/** Paragraphs of biography shown before "Read more". */
const BIO_PARAGRAPHS = 2;

async function loadPerson(params: PageProps<"/person/[id]">["params"]): Promise<PersonDetails> {
  const { id } = await params;
  if (!/^\d{1,10}$/.test(id)) notFound();
  const person = await getPerson(Number(id));
  if (!person) notFound();
  return person;
}

/** Prerender today's most popular people. The rest render on first visit, then stay cached. */
export async function generateStaticParams() {
  return (await getPopularPeople()).slice(0, 10).map((person) => ({ id: String(person.id) }));
}

export async function generateMetadata({ params }: PageProps<"/person/[id]">): Promise<Metadata> {
  const person = await loadPerson(params);
  const description = person.biography.split("\n")[0] || `Films and series with ${person.name}.`;
  return { title: person.name, description, openGraph: { title: person.name, description } };
}

function formatDate(iso: string) {
  const date = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

export default async function PersonPage({ params }: PageProps<"/person/[id]">) {
  const person = await loadPerson(params);
  const paragraphs = person.biography.split(/\n+/).filter(Boolean);
  const born = [person.born && `Born ${formatDate(person.born)}`, person.birthplace && `in ${person.birthplace}`].filter(Boolean).join(" ");

  return (
    <div className="flex flex-col gap-14">
      <section aria-labelledby="person" className="flex flex-col gap-8 sm:flex-row sm:items-start">
        <div className="relative aspect-[2/3] w-40 flex-none overflow-hidden rounded-3xl bg-raised sm:w-56">
          <TmdbProfile path={person.profilePath} alt={person.name} sizes="(min-width: 640px) 224px, 160px" priority />
        </div>
        <div className="flex max-w-[65ch] flex-col gap-4">
          {person.department && (
            <p className="font-mono text-xs tracking-[0.1em] text-accent uppercase">{person.department}</p>
          )}
          <h1 id="person" className="font-display text-[clamp(40px,5vw,64px)] leading-none font-extrabold tracking-[-0.045em] text-balance">
            {person.name}
          </h1>
          {(born || person.died) && (
            <p className="font-mono text-xs text-muted">
              {born}
              {person.died && `${born ? " · " : ""}Died ${formatDate(person.died)}`}
            </p>
          )}
          {paragraphs.length > 0 && (
            <div className="flex flex-col gap-3 text-fg-soft">
              {paragraphs.slice(0, BIO_PARAGRAPHS).map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
              {paragraphs.length > BIO_PARAGRAPHS && (
                <details className="group flex flex-col gap-3">
                  <summary className="w-fit cursor-pointer list-none font-medium text-accent hover:text-accent-soft [&::-webkit-details-marker]:hidden">
                    <span className="group-open:hidden">Read more</span>
                    <span className="hidden group-open:inline">Show less</span>
                  </summary>
                  <div className="flex flex-col gap-3 pt-3">
                    {paragraphs.slice(BIO_PARAGRAPHS).map((paragraph) => (
                      <p key={paragraph}>{paragraph}</p>
                    ))}
                  </div>
                </details>
              )}
            </div>
          )}
          <div className="pt-1">
            <ShareButton title={person.name} text={`${person.name}: films and series on Cue`} />
          </div>
        </div>
      </section>

      <Section id="known-for" title="Known for">
        <MediaGrid
          items={person.credits}
          badges={serviceBadges(person.credits)}
          empty={`TMDb doesn't list any films or series for ${person.name} yet.`}
        />
      </Section>
    </div>
  );
}
