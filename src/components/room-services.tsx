import Link from "next/link";
import { AddSharedTitles } from "@/components/add-shared-titles";
import { TmdbLogo } from "@/components/tmdb-image";
import { resolveRegion } from "@/lib/region";
import type { RoomMember } from "@/lib/rooms";
import { getServices } from "@/lib/tmdb";

type RoomServicesProps = {
  roomId: string;
  members: RoomMember[];
  /** Provider ids every member with services has. */
  shared: number[];
};

/**
 * What the group can all watch: the services you share, with a button to fill the deck from them.
 * Says who hasn't chosen services, since they aren't counted.
 */
export async function RoomServices({ roomId, members, shared }: RoomServicesProps) {
  const withServices = members.filter((m) => m.hasServices);
  const without = members.filter((m) => !m.hasServices);
  const youHaveNone = without.some((m) => m.isYou);
  if (withServices.length === 0 && !youHaveNone) return null;

  const region = await resolveRegion(undefined);
  const byId = new Map((await getServices(region)).map((service) => [service.id, service]));
  const services = shared.map((id) => byId.get(id)).filter((service) => service !== undefined);

  return (
    <section aria-labelledby="room-services" className="flex flex-col gap-3 rounded-panel border border-line bg-surface p-panel">
      <h2 id="room-services" className="font-mono text-xs tracking-label text-muted uppercase">
        What you can all watch
      </h2>
      {services.length > 0 ? (
        <>
          <ul className="flex flex-wrap gap-2">
            {services.map((service) => (
              <li key={service.id} className="flex items-center gap-2 rounded-full bg-raised py-1 pr-3.5 pl-1 font-medium">
                {service.logoPath && <TmdbLogo path={service.logoPath} size={28} className="size-7 rounded-full" />}
                {service.name}
              </li>
            ))}
          </ul>
          <AddSharedTitles roomId={roomId} />
        </>
      ) : (
        withServices.length > 0 && <p className="text-fg-soft">There&apos;s no streaming service you all have.</p>
      )}
      {without.length > 0 && (
        <p className="text-meta text-muted">
          {notCounted(without)}{" "}
          {youHaveNone && (
            <Link href="/services" className="link-inline">
              Choose my services
            </Link>
          )}
        </p>
      )}
    </section>
  );
}

/** "Sam hasn't chosen services, so theirs aren't counted", for one person, you, or several. */
function notCounted(members: RoomMember[]): string {
  const names = members.map((m) => (m.isYou ? "You" : m.name));
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
  if (members.length > 1) return `${list} haven't chosen services, so they aren't counted.`;
  return members[0].isYou ? "You haven't chosen services, so yours aren't counted." : `${list} hasn't chosen services, so theirs aren't counted.`;
}
