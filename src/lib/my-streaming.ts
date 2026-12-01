import "server-only";
import type { Provider } from "@/types/media";

/** The visitor's services a title is on, in the order their country ranks them. */
export function yourServicesOn(
  streamingIds: number[],
  { mine, services }: { mine: Set<number>; services: Provider[] },
): Provider[] {
  return services.filter((s) => mine.has(s.id) && streamingIds.includes(s.id));
}
