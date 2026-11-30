import Link from "next/link";
import type { ReactNode } from "react";
import { CheckIcon } from "@/components/icons";
import { PendingOverlay } from "@/components/link-pending";
import { TmdbLogo } from "@/components/tmdb-image";
import {
  activeExtras,
  browseHref,
  ERAS,
  genresFor,
  LENGTHS,
  RATINGS,
  SORTS,
  toggleService,
  TYPES,
  type BrowseState,
} from "@/lib/browse";
import type { Provider } from "@/types/media";

/** How many services show before "More services". The rest are one click away. */
const TOP_SERVICES = 10;

type BrowseFiltersProps = {
  state: BrowseState;
  services: Provider[];
};

// Every option is a link to the filtered URL: no client state, works without JavaScript,
// and the back button steps through filter changes.
export function BrowseFilters({ state, services }: BrowseFiltersProps) {
  const top = services.filter((s, i) => i < TOP_SERVICES || state.services.includes(s.id));
  const more = services.filter((s) => !top.includes(s));
  const extras = activeExtras(state);

  return (
    <div className="flex flex-col gap-6 rounded-3xl border border-line bg-surface p-[clamp(20px,3vw,28px)]">
      <div className="flex flex-wrap gap-x-8 gap-y-4">
        <FilterGroup label="Show">
          <Segmented>
            {TYPES.map((type) => (
              <SegmentLink
                key={type.id}
                // Drop a genre the new type doesn't have (e.g. Horror when switching to TV).
                href={browseHref(state, {
                  type: type.id,
                  genre: genresFor(type.id).some((g) => g.id === state.genre) ? state.genre : null,
                })}
                active={state.type === type.id}
              >
                {type.label}
              </SegmentLink>
            ))}
          </Segmented>
        </FilterGroup>
        <FilterGroup label="Sort by">
          <Segmented>
            {SORTS.map((sort) => (
              <SegmentLink key={sort.id} href={browseHref(state, { sort: sort.id })} active={state.sort === sort.id}>
                {sort.label}
              </SegmentLink>
            ))}
          </Segmented>
        </FilterGroup>
      </div>

      <FilterGroup
        label="Streaming on"
        action={
          state.services.length > 0 && (
            <Link
              href={browseHref(state, { services: [] })}
              scroll={false}
              className="font-mono text-xs text-accent hover:text-accent-soft"
            >
              Any service
            </Link>
          )
        }
      >
        <ServiceList services={top} state={state} />
        {more.length > 0 && (
          <details className="group">
            <summary className="w-fit cursor-pointer list-none font-medium text-fg-soft hover:text-fg [&::-webkit-details-marker]:hidden">
              <span className="group-open:hidden">More services ({more.length})</span>
              <span className="hidden group-open:inline">Fewer services</span>
            </summary>
            <div className="pt-3">
              <ServiceList services={more} state={state} />
            </div>
          </details>
        )}
      </FilterGroup>

      <FilterGroup label="Genre">
        <ul className="flex flex-wrap gap-2">
          <li>
            <ChipLink href={browseHref(state, { genre: null })} active={state.genre === null}>
              Any
            </ChipLink>
          </li>
          {genresFor(state.type).map((genre) => (
            <li key={genre.id}>
              <ChipLink href={browseHref(state, { genre: genre.id })} active={state.genre === genre.id}>
                {genre.label}
              </ChipLink>
            </li>
          ))}
        </ul>
      </FilterGroup>

      <details open={extras > 0} className="group/more border-t border-line pt-5">
        <summary className="w-fit cursor-pointer list-none font-medium text-fg-soft hover:text-fg [&::-webkit-details-marker]:hidden">
          More filters{extras > 0 && <span className="ml-1.5 font-mono text-xs text-accent">({extras} on)</span>}
          <span aria-hidden className="ml-1.5 inline-block transition-transform group-open/more:rotate-180">
            ▾
          </span>
        </summary>
        <div className="flex flex-wrap gap-x-8 gap-y-5 pt-4">
          {state.type !== "tv" && (
            <FilterGroup label="Movie length">
              <Segmented>
                <SegmentLink href={browseHref(state, { length: null })} active={state.length === null}>
                  Any
                </SegmentLink>
                {LENGTHS.map((length) => (
                  <SegmentLink key={length.id} href={browseHref(state, { length: length.id })} active={state.length === length.id}>
                    {length.label}
                  </SegmentLink>
                ))}
              </Segmented>
            </FilterGroup>
          )}
          <FilterGroup label="Released">
            <Segmented>
              <SegmentLink href={browseHref(state, { era: null })} active={state.era === null}>
                Any
              </SegmentLink>
              {ERAS.map((era) => (
                <SegmentLink key={era.id} href={browseHref(state, { era: era.id })} active={state.era === era.id}>
                  {era.label}
                </SegmentLink>
              ))}
            </Segmented>
          </FilterGroup>
          <FilterGroup label="Rating">
            <Segmented>
              <SegmentLink href={browseHref(state, { rating: null })} active={state.rating === null}>
                Any
              </SegmentLink>
              {RATINGS.map((rating) => (
                <SegmentLink key={rating.id} href={browseHref(state, { rating: rating.id })} active={state.rating === rating.id}>
                  <span aria-hidden>★&nbsp;</span>
                  {rating.label}
                </SegmentLink>
              ))}
            </Segmented>
          </FilterGroup>
        </div>
      </details>
    </div>
  );
}

function ChipLink({ href, active, children }: { href: string; active: boolean; children: ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      prefetch={false}
      aria-current={active ? "true" : undefined}
      className={`relative flex min-h-10 items-center rounded-full border px-4 font-medium transition-[border-color,background-color,color] duration-300 ${
        active ? "border-fg bg-fg text-bg" : "border-line-strong bg-raised text-fg-soft hover:border-fg/40 hover:text-fg"
      }`}
    >
      {children}
      <PendingOverlay />
    </Link>
  );
}

function FilterGroup({ label, action, children }: { label: string; action?: ReactNode; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex min-w-0 flex-col gap-2.5">
      <div className="flex items-center gap-4">
        <p className="font-mono text-xs tracking-[0.1em] text-muted uppercase" aria-hidden>
          {label}
        </p>
        {action}
      </div>
      {children}
    </div>
  );
}

function Segmented({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap gap-1 self-start rounded-full border border-line bg-bg p-1">{children}</div>;
}

function SegmentLink({ href, active, children }: { href: string; active: boolean; children: ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      prefetch={false}
      aria-current={active ? "true" : undefined}
      className={`relative flex min-h-10 items-center rounded-full px-4.5 font-medium transition-colors duration-300 ${
        active ? "bg-fg text-bg" : "text-muted hover:text-fg"
      }`}
    >
      {children}
      <PendingOverlay className={`rounded-full ${active ? "bg-fg text-bg" : "bg-bg text-fg"}`} />
    </Link>
  );
}

function ServiceList({ services, state }: { services: Provider[]; state: BrowseState }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {services.map((service) => {
        const selected = state.services.includes(service.id);
        return (
          <li key={service.id}>
            <Link
              href={browseHref(state, { services: toggleService(state, service.id) })}
              scroll={false}
              prefetch={false}
              aria-current={selected ? "true" : undefined}
              className={`relative flex min-h-11 items-center gap-2.5 rounded-full border py-1 pr-4 pl-1 font-medium transition-[border-color,background-color,color] duration-300 ${
                selected
                  ? "border-accent bg-accent/15 text-fg"
                  : "border-line-strong bg-raised text-fg-soft hover:border-fg/40 hover:text-fg"
              }`}
            >
              {service.logoPath ? (
                <TmdbLogo path={service.logoPath} size={32} className="size-8 rounded-full" />
              ) : (
                <span className="grid size-8 place-items-center rounded-full bg-line text-sm" aria-hidden>
                  {service.name.slice(0, 1)}
                </span>
              )}
              {service.name}
              {selected && <CheckIcon size={14} className="text-accent" />}
              {selected && <span className="sr-only">(selected)</span>}
              <PendingOverlay className={`rounded-full ${selected ? "bg-[color-mix(in_oklab,var(--color-accent)_15%,var(--color-raised))]" : "bg-raised"}`} />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function BrowseFiltersSkeleton() {
  return <div className="h-[260px] animate-pulse rounded-3xl border border-line bg-surface" aria-hidden />;
}
