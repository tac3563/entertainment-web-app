import type { Metadata } from "next";
import { cache, Suspense } from "react";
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

type SearchParams = PageProps<"/services">["searchParams"];

/** Your country's services and the ones you've chosen. Cached per request, for the parts that stream separately. */
const loadServices = cache(async (searchParams: SearchParams) => {
  const [{ region: requested }, myServices] = await Promise.all([searchParams, getMyServices()]);
  const region = await resolveRegion(requested);
  const [services, regionCodes] = await Promise.all([getServices(region), getWatchRegions()]);
  return { region, services, regionCodes, myServices };
});

// The heading and intro are in the static shell, with the country streaming into the intro's
// paragraph, so the page's largest text paints straight away rather than with the streamed content.
export default function ServicesPage({ searchParams }: PageProps<"/services">) {
  return (
    <Section
      id="services"
      as="h1"
      title={site.services.nav}
      action={
        <Suspense fallback={null}>
          <ServicesRegionSelect searchParams={searchParams} />
        </Suspense>
      }
    >
      <p className="-mt-2 text-fg-soft">
        {INTRO}
        <Suspense fallback={null}>
          <ShowingCountry searchParams={searchParams} />
        </Suspense>
      </p>
      <Suspense
        fallback={
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(220px,100%),1fr))] gap-2.5" aria-busy aria-label="Loading">
            {Array.from({ length: 12 }, (_, i) => (
              <div key={i} className="h-14 animate-pulse rounded-2xl bg-raised" />
            ))}
          </div>
        }
      >
        <ServicesList searchParams={searchParams} />
      </Suspense>
    </Section>
  );
}

async function ServicesRegionSelect({ searchParams }: { searchParams: SearchParams }) {
  const { region, regionCodes } = await loadServices(searchParams);
  const regions = [...new Set([region, ...regionCodes])]
    .map((code) => ({ code, name: regionName(code) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return <RegionSelect value={region} options={regions} />;
}

async function ShowingCountry({ searchParams }: { searchParams: SearchParams }) {
  const { region } = await loadServices(searchParams);
  return <> Showing services in {regionName(region)}.</>;
}

async function ServicesList({ searchParams }: { searchParams: SearchParams }) {
  const { region, services, myServices } = await loadServices(searchParams);
  // Keyed on the country, so switching it starts from that country's list.
  return <ServicesForm key={region} services={services} selected={myServices} region={region} />;
}
