import { cache, Suspense, type ReactNode } from "react";
import { TmdbLogo } from "@/components/tmdb-image";
import { getMyServices } from "@/lib/preferences";
import { resolveRegion } from "@/lib/region";
import { getServices, getStreamingIds } from "@/lib/tmdb";
import type { MediaItem } from "@/types/media";

// The visitor's services and country, worked out once per request however many cards ask.
const badgeContext = cache(async () => {
  const mine = await getMyServices();
  if (mine.length === 0) return null;
  const region = await resolveRegion(undefined);
  const services = await getServices(region);
  return { mine: new Set(mine), region, services };
});

/**
 * A badge slot per card, keyed by `MediaItem.key`. Each badge streams in on its own behind an
 * empty fallback, so cards never wait for it and a static page keeps its prerendered shell.
 */
export function serviceBadges(items: MediaItem[]): Record<string, ReactNode> {
  return Object.fromEntries(
    items.map((item) => [
      item.key,
      <Suspense key={item.key} fallback={null}>
        <ServiceBadge item={item} />
      </Suspense>,
    ]),
  );
}

async function ServiceBadge({ item }: { item: MediaItem }) {
  const context = await badgeContext();
  if (!context) return null;

  const streaming = await getStreamingIds(item.kind, item.id, context.region);
  // In the order the visitor's country ranks them, so the best-known service leads.
  const yours = context.services.filter((s) => context.mine.has(s.id) && streaming.includes(s.id));
  const [first, ...rest] = yours;
  if (!first) return null;

  const names = yours.map((s) => s.name).join(", ");
  return (
    <span className="absolute bottom-2.5 left-2.5 flex max-w-[calc(100%-20px)] animate-fade-in items-center gap-1.5 rounded-full bg-bg/75 py-1 pr-2.5 pl-1 text-xs font-medium backdrop-blur-sm">
      {first.logoPath && <TmdbLogo path={first.logoPath} size={20} className="size-5 flex-none rounded-full" />}
      <span className="truncate">
        <span className="sr-only">Included with your services: {names}</span>
        <span aria-hidden>
          On {first.name}
          {rest.length > 0 && <span className="text-muted"> +{rest.length}</span>}
        </span>
      </span>
    </span>
  );
}
