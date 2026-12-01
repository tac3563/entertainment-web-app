"use client";

import { Section } from "@/components/media-grid";
import { ServiceBadgeView } from "@/components/service-badge-view";
import { TrendingRail } from "@/components/trending-rail";
import { useMyStreaming } from "@/hooks/use-my-streaming";
import { useRecommendations } from "@/hooks/use-recommendations";
import { useWatchlist } from "@/hooks/use-watchlist";

const COUNT = 12;

/**
 * "Because you saved X": recommendations for your most recently saved title, leaving out anything
 * you've already saved, watched or said "Not for me" to. Nothing shows until you've saved something.
 */
export function BecauseYouSaved() {
  const { ready, allItems, everSaved, watched, hidden } = useWatchlist();
  // The saved title you added most recently, across all your lists.
  const latest = ready ? [...allItems].sort((a, b) => (everSaved[b.key] ?? 0) - (everSaved[a.key] ?? 0))[0] : undefined;
  const recommendations = useRecommendations(latest?.key ?? null);

  const saved = new Set(allItems.map((item) => item.key));
  const items = (recommendations?.items ?? [])
    .filter((item) => !saved.has(item.key) && !(item.key in watched) && !(item.key in hidden))
    .slice(0, COUNT);
  const streaming = useMyStreaming(items.map((item) => item.key));

  if (!latest || items.length === 0) return null;

  const badges = Object.fromEntries(
    Object.entries(streaming?.titles ?? {}).map(([key, yours]) => [key, <ServiceBadgeView key={key} yours={yours} />]),
  );

  return (
    <Section id="because-you-saved" title={`Because you saved ${latest.title}`}>
      <TrendingRail items={items} startRank={null} badges={badges} label={`Recommended because you saved ${latest.title}`} />
    </Section>
  );
}
