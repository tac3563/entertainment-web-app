"use client";

import Link from "next/link";
import { useActionState } from "react";
import { saveServices } from "@/app/services/actions";
import { CheckIcon } from "@/components/icons";
import { Spinner } from "@/components/spinner";
import { TmdbLogo } from "@/components/tmdb-image";
import type { Provider } from "@/types/media";

/** How many services show before "More services". */
const TOP_SERVICES = 20;

type ServicesFormProps = {
  services: Provider[];
  /** Ids already saved. */
  selected: number[];
  region: string;
};

// Real checkboxes in a form posted to a Server Function: it works before JavaScript loads, and
// keyboard and screen reader users get native checkbox behaviour.
export function ServicesForm({ services, selected, region }: ServicesFormProps) {
  const [result, action, pending] = useActionState(saveServices, null);
  const top = services.filter((s, i) => i < TOP_SERVICES || selected.includes(s.id));
  const more = services.filter((s) => !top.includes(s));

  return (
    <form action={action} className="flex flex-col gap-6">
      <input type="hidden" name="region" value={region} />
      <fieldset className="flex flex-col gap-4">
        <legend className="sr-only">Your streaming services</legend>
        <ServiceGrid services={top} selected={selected} />
        {more.length > 0 && (
          <details className="group">
            <summary className="w-fit cursor-pointer list-none font-medium text-fg-soft hover:text-fg [&::-webkit-details-marker]:hidden">
              <span className="group-open:hidden">More services ({more.length})</span>
              <span className="hidden group-open:inline">Fewer services</span>
            </summary>
            <div className="pt-4">
              <ServiceGrid services={more} selected={selected} />
            </div>
          </details>
        )}
      </fieldset>

      <div className="sticky bottom-4 flex flex-wrap items-center gap-x-5 gap-y-3 self-start rounded-full border border-line-strong bg-surface/90 py-2 pr-5 pl-2 backdrop-blur-md">
        <button
          type="submit"
          disabled={pending}
          className="flex min-h-12 cursor-pointer items-center gap-2.5 rounded-full bg-fg px-6 font-semibold text-bg transition-transform duration-200 ease-out-expo hover:scale-[1.03] active:scale-95 disabled:cursor-wait disabled:opacity-70"
        >
          {pending && <Spinner size={16} />}
          {pending ? "Saving…" : "Save my services"}
        </button>
        <p aria-live="polite" className="text-fg-soft">
          {result &&
            (result.saved > 0 ? (
              <>
                Saved {result.saved} {result.saved === 1 ? "service" : "services"}.{" "}
                <Link href="/browse" className="font-medium text-accent hover:text-accent-soft">
                  Browse what&apos;s on them →
                </Link>
              </>
            ) : (
              "Cleared. Browse will show every service."
            ))}
        </p>
      </div>
    </form>
  );
}

function ServiceGrid({ services, selected }: { services: Provider[]; selected: number[] }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(min(220px,100%),1fr))] gap-2.5">
      {services.map((service) => (
        <label
          key={service.id}
          className="group/service flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border border-line-strong bg-raised py-2 pr-4 pl-2 transition-[border-color,background-color] duration-200 hover:border-fg/40 has-checked:border-accent has-checked:bg-accent/15 has-focus-visible:outline-2 has-focus-visible:outline-offset-3 has-focus-visible:outline-accent"
        >
          <input
            type="checkbox"
            name="service"
            value={service.id}
            defaultChecked={selected.includes(service.id)}
            className="sr-only"
          />
          {service.logoPath ? (
            <TmdbLogo path={service.logoPath} size={40} className="size-10 rounded-[10px]" />
          ) : (
            <span className="grid size-10 place-items-center rounded-[10px] bg-line font-semibold" aria-hidden>
              {service.name.slice(0, 1)}
            </span>
          )}
          <span className="min-w-0 flex-1 font-medium">{service.name}</span>
          <span
            aria-hidden
            className="grid size-6 flex-none place-items-center rounded-full border border-line-strong text-bg transition-colors group-has-checked/service:border-accent group-has-checked/service:bg-accent"
          >
            <CheckIcon size={13} className="opacity-0 group-has-checked/service:opacity-100" />
          </span>
        </label>
      ))}
    </div>
  );
}
