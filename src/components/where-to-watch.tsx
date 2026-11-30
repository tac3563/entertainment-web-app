import { ExternalIcon } from "@/components/icons";
import { Section } from "@/components/media-grid";
import { RegionSelect } from "@/components/region-select";
import { TmdbLogo } from "@/components/tmdb-image";
import { regionName } from "@/lib/region";
import type { Provider, TitleDetails } from "@/types/media";

const SECTION_ID = "where-to-watch";

type WhereToWatchProps = {
  title: TitleDetails;
  region: string;
};

export function WhereToWatch({ title, region }: WhereToWatchProps) {
  const options = title.watch[region];
  const country = regionName(region);
  const otherCountries = Object.keys(title.watch).filter((code) => code !== region).length;

  const regions = [...new Set([region, ...Object.keys(title.watch)])]
    .map((code) => ({ code, name: regionName(code) }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const groups = options
    ? [
        { label: "Stream", providers: options.stream },
        { label: "Rent", providers: options.rent },
        { label: "Buy", providers: options.buy },
      ].filter((group) => group.providers.length > 0)
    : [];

  return (
    <Section id={SECTION_ID} title="Where to watch" action={<RegionSelect value={region} options={regions} />}>
      <div className="flex flex-col gap-6 rounded-3xl border border-line bg-surface p-[clamp(20px,3vw,32px)]">
        {options ? (
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(260px,100%),1fr))] gap-x-8 gap-y-6">
            {groups.map((group) => (
              <div key={group.label} className="flex flex-col gap-3">
                <h3 className="font-mono text-xs tracking-[0.1em] text-muted uppercase">{group.label}</h3>
                <ul className="flex flex-wrap gap-2.5">
                  {group.providers.map((provider) => (
                    <li key={provider.id}>
                      <ProviderLink provider={provider} href={options.link} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            <p className="text-fg">
              {title.title} isn&apos;t streaming, for rent or for sale in {country} right now.
            </p>
            <p className="text-muted">
              {otherCountries > 0
                ? `It's available in ${otherCountries} other ${otherCountries === 1 ? "country" : "countries"}. Pick one above to see where.`
                : "We couldn't find it on any service in any country yet."}
            </p>
          </div>
        )}

        <p className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-line pt-5 text-[13px] text-muted">
          <span>
            {options
              ? "Each service opens TMDb's watch page, with links straight to the title."
              : "Availability changes often, so check back."}
          </span>
          <a href="https://www.justwatch.com" target="_blank" rel="noreferrer" className="hover:text-fg">
            Availability from JustWatch
          </a>
        </p>
      </div>
    </Section>
  );
}

function ProviderLink({ provider, href }: { provider: Provider; href: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="group flex min-h-14 items-center gap-3 rounded-2xl border border-line-strong bg-raised py-2 pr-4 pl-2 transition-[transform,border-color] duration-200 ease-out-expo hover:-translate-y-0.5 hover:border-accent"
    >
      {provider.logoPath ? (
        <TmdbLogo path={provider.logoPath} size={40} className="size-10 rounded-[10px]" />
      ) : (
        <span className="grid size-10 place-items-center rounded-[10px] bg-line font-semibold" aria-hidden>
          {provider.name.slice(0, 1)}
        </span>
      )}
      <span className="flex flex-col leading-tight">
        <span className="font-medium">{provider.name}</span>
        {provider.note && <span className="font-mono text-xs text-accent">{provider.note}</span>}
      </span>
      <ExternalIcon className="text-muted transition-colors group-hover:text-fg" />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}

export function WhereToWatchSkeleton() {
  return (
    <Section id={SECTION_ID} title="Where to watch">
      <div className="flex flex-col gap-3 rounded-3xl border border-line bg-surface p-[clamp(20px,3vw,32px)]" aria-busy aria-label="Loading">
        <div className="h-3 w-16 animate-pulse rounded bg-raised" />
        <div className="flex flex-wrap gap-2.5">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="h-14 w-40 animate-pulse rounded-2xl bg-raised" />
          ))}
        </div>
      </div>
    </Section>
  );
}
