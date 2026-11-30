"use client";

import { useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

type RegionSelectProps = {
  value: string;
  /** Sorted by name. */
  options: { code: string; name: string }[];
};

// The region lives in the URL, so a link to a title shows the same country to whoever opens it.
export function RegionSelect({ value, options }: RegionSelectProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  return (
    <div className="flex items-center gap-2.5">
      <label htmlFor="watch-region" className="font-mono text-xs text-muted">
        Country
      </label>
      <select
        id="watch-region"
        value={value}
        aria-busy={isPending}
        onChange={(event) => {
          // Keep the page's other params (e.g. browse filters) and change only the country.
          const params = new URLSearchParams(searchParams);
          params.set("region", event.target.value);
          startTransition(() => router.replace(`${pathname}?${params}`, { scroll: false }));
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
