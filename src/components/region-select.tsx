"use client";

import { useId, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { saveRegion } from "@/app/services/actions";
import { Spinner } from "@/components/spinner";

type RegionSelectProps = {
  value: string;
  /** Sorted by name. */
  options: { code: string; name: string }[];
};

// The region goes in the URL, so a shared link shows the same country to whoever opens it, and is
// saved so it carries on to the next page.
export function RegionSelect({ value, options }: RegionSelectProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const selectId = useId();

  return (
    <div className="flex items-center gap-2.5">
      {isPending ? (
        <Spinner size={14} label="Updating country" className="text-accent" />
      ) : null}
      <label htmlFor={selectId} className="font-mono text-xs text-muted">
        Country
      </label>
      <select
        id={selectId}
        value={value}
        aria-busy={isPending}
        onChange={(event) => {
          // Keep the page's other params (e.g. browse filters) and change only the country.
          const region = event.target.value;
          const params = new URLSearchParams(searchParams);
          params.set("region", region);
          startTransition(async () => {
            await saveRegion(region);
            router.replace(`${pathname}?${params}`, { scroll: false });
          });
        }}
        className={`min-h-10 cursor-pointer rounded-full border border-line-strong bg-surface px-3.5 text-fg transition-[border-color,opacity] hover:border-accent ${
          isPending ? "opacity-60" : ""
        }`}
      >
        {options.map((option) => (
          <option key={option.code} value={option.code}>
            {option.name}
          </option>
        ))}
      </select>
    </div>
  );
}
