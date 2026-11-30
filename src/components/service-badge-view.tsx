import { TmdbLogo } from "@/components/tmdb-image";
import type { Provider } from "@/types/media";

// The badge's look, shared by the server-rendered badge (browse, home) and the watchlist, which
// renders in the browser. `yours` is the visitor's services this title is on, best-known first.
export function ServiceBadgeView({ yours }: { yours: Pick<Provider, "id" | "name" | "logoPath">[] }) {
  const [first, ...rest] = yours;
  if (!first) return null;

  return (
    <span className="absolute bottom-2.5 left-2.5 flex max-w-[calc(100%-20px)] animate-fade-in items-center gap-1.5 rounded-full bg-bg/75 py-1 pr-2.5 pl-1 text-xs font-medium backdrop-blur-sm">
      {first.logoPath && <TmdbLogo path={first.logoPath} size={20} className="size-5 flex-none rounded-full" />}
      <span className="truncate">
        <span className="sr-only">Included with your services: {yours.map((s) => s.name).join(", ")}</span>
        <span aria-hidden>
          On {first.name}
          {rest.length > 0 && <span className="text-muted"> +{rest.length}</span>}
        </span>
      </span>
    </span>
  );
}
