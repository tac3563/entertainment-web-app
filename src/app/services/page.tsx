import type { Metadata } from "next";
import { Suspense } from "react";
import { Section } from "@/components/media-grid";
import { RegionSelect } from "@/components/region-select";
import { ServicesForm } from "@/components/services-form";
import { site } from "@/config/site";
import { getMyServices } from "@/lib/preferences";
import { regionName, resolveRegion } from "@/lib/region";
import { getServices, getWatchRegions } from "@/lib/tmdb";

export const metadata: Metadata = {
  title: site.services.nav,
  description: "Pick the streaming services you have, and Cue shows what you can watch on them first.",
};

const INTRO = "Pick the services you have. Browse opens on them, and title pages show them first.";

export default function ServicesPage({ searchParams }: PageProps<"/services">) {
  return (
    <Suspense
      fallback={
        <Section id="services" as="h1" title={site.services.nav}>
          <p className="-mt-2 text-fg-soft">{INTRO}</p>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(220px,100%),1fr))] gap-2.5" aria-busy aria-label="Loading">
            {Array.from({ length: 12 }, (_, i) => (
              <div key={i} className="h-14 animate-pulse rounded-2xl bg-raised" />
            ))}
          </div>
        </Section>
      }
    >
      <Services searchParams={searchParams} />
    </Suspense>
  );
}

async function Services({ searchParams }: Pick<PageProps<"/services">, "searchParams">) {
  const [{ region: requested }, myServices] = await Promise.all([searchParams, getMyServices()]);
  const region = await resolveRegion(requested);
  const [services, regionCodes] = await Promise.all([getServices(region), getWatchRegions()]);

  const regions = [...new Set([region, ...regionCodes])]
    .map((code) => ({ code, name: regionName(code) }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <Section id="services" as="h1" title={site.services.nav} action={<RegionSelect value={region} options={regions} />}>
      <p className="-mt-2 text-fg-soft">
        {INTRO} Showing services in {regionName(region)}.
      </p>
      {/* Keyed on the country, so switching it starts from that country's list. */}
      <ServicesForm key={region} services={services} selected={myServices} region={region} />
    </Section>
  );
}
