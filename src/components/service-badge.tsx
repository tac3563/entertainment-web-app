import { cache, Suspense, type ReactNode } from "react";
import { ServiceBadgeView } from "@/components/service-badge-view";
import { yourServicesOn } from "@/lib/my-streaming";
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
  return <ServiceBadgeView yours={yourServicesOn(streaming, context)} />;
}
