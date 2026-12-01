"use client";

import { useId } from "react";
import type { MyList } from "@/lib/my-lists";

type ListSelectProps = {
  lists: MyList[];
  value: string;
  onChange: (listId: string) => void;
  label?: string;
};

/** Pick one of your lists, e.g. which to vote on. Only worth showing when there's more than one. */
export function ListSelect({ lists, value, onChange, label = "List" }: ListSelectProps) {
  const id = useId();
  return (
    <div className="flex items-center gap-2.5">
      <label htmlFor={id} className="font-mono text-xs text-muted">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-10 cursor-pointer rounded-full border border-line-strong bg-surface px-3.5 text-fg transition-colors hover:border-accent"
      >
        {lists.map((list) => (
          <option key={list.id} value={list.id}>
            {list.name} ({list.keys.length})
          </option>
        ))}
      </select>
    </div>
  );
}
