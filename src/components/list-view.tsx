"use client";

import { useRouter } from "next/navigation";
import { useId, useMemo, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { CheckIcon, PlusIcon } from "@/components/icons";
import { MediaGrid, Section } from "@/components/media-grid";
import { ServiceBadgeView } from "@/components/service-badge-view";
import { ShareButton } from "@/components/share-button";
import { Spinner } from "@/components/spinner";
import { StartVote } from "@/components/start-vote";
import { useMyStreaming } from "@/hooks/use-my-streaming";
import { useWatchlist } from "@/hooks/use-watchlist";
import { listHref, listsInUrl, listTitle, MAX_LISTS, type SharedList } from "@/lib/shared-lists";
import type { MediaItem } from "@/types/media";

export type ResolvedList = { name: string | null; items: MediaItem[] };

type Owner = { id: string; label: string; isYou: boolean };
type Group = { id: string; title: string; items: MediaItem[] };

const NAME_KEY = "cue-name";

function readName(): string | null {
  try {
    return localStorage.getItem(NAME_KEY)?.trim() || null;
  } catch {
    return null;
  }
}

/** A person's name for headings: "Tom", or "List 2" when the link didn't include one. */
function ownerLabel(list: ResolvedList, index: number) {
  return list.name ?? `List ${index + 1}`;
}

/**
 * Shared lists, set against yours when you have one. Titles everyone wants come first, then ones
 * on most lists, then each person's own. Within each group, titles on your services lead.
 */
export function ListView({ lists }: { lists: ResolvedList[] }) {
  const { ready, items: mine } = useWatchlist();
  const comparing = ready && mine.length > 0;

  const owners: Owner[] = [
    ...lists.map((list, i) => ({ id: `list-${i}`, label: ownerLabel(list, i), isYou: false })),
    ...(comparing ? [{ id: "you", label: "You", isYou: true }] : []),
  ];

  // Every title once, with the people whose lists it's on.
  const titles = useMemo(() => {
    const byKey = new Map<string, { item: MediaItem; owners: Set<string> }>();
    const add = (item: MediaItem, owner: string) => {
      const entry = byKey.get(item.key) ?? { item, owners: new Set<string>() };
      entry.owners.add(owner);
      byKey.set(item.key, entry);
    };
    lists.forEach((list, i) => list.items.forEach((item) => add(item, `list-${i}`)));
    if (comparing) mine.forEach((item) => add(item, "you"));
    return [...byKey.values()];
  }, [lists, mine, comparing]);

  const streaming = useMyStreaming(useMemo(() => titles.map((t) => t.item.key), [titles]));
  const onYours = (key: string) => (streaming?.titles[key]?.length ?? 0) > 0;
  const badges = Object.fromEntries(
    Object.entries(streaming?.titles ?? {}).map(([key, yours]) => [key, <ServiceBadgeView key={key} yours={yours} />]),
  );
  // Stable sort: on your services first, otherwise the order the lists gave.
  const byServices = (items: MediaItem[]) => [...items].sort((a, b) => Number(onYours(b.key)) - Number(onYours(a.key)));

  if (owners.length === 1) {
    return <SingleList list={lists[0]} badges={badges} streaming={streaming} />;
  }

  const total = owners.length;
  const groups: Group[] = [];
  const everyone = titles.filter((t) => t.owners.size === total).map((t) => t.item);
  groups.push({
    id: "everyone",
    title: total === 2 && comparing ? "You both want to watch" : "On everyone's list",
    items: byServices(everyone),
  });
  for (let count = total - 1; count >= 2; count--) {
    const items = titles.filter((t) => t.owners.size === count).map((t) => t.item);
    groups.push({ id: `count-${count}`, title: `On ${count} of ${total} lists`, items: byServices(items) });
  }
  for (const owner of owners) {
    const items = titles.filter((t) => t.owners.size === 1 && t.owners.has(owner.id)).map((t) => t.item);
    groups.push({
      id: `only-${owner.id}`,
      title: owner.isYou ? "Only on yours" : `Only on ${listTitle(owner.label)}`,
      items: byServices(items),
    });
  }

  const myName = readName();
  const withMine = listHref([
    ...lists.map((list) => ({ name: list.name, keys: list.items.map((item) => item.key) })),
    { name: myName, keys: mine.map((item) => item.key) },
  ].slice(0, MAX_LISTS));
  const everyoneCount = everyone.length;

  return (
    <div className="flex flex-col gap-14">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div className="flex flex-col gap-3">
          <h1 className="font-display text-display-lg leading-none font-extrabold tracking-display">
            Compare lists
          </h1>
          <ul className="flex flex-wrap gap-2" aria-label="Lists">
            {owners.map((owner) => (
              <li key={owner.id} className="rounded-full border border-line-strong bg-surface px-3.5 py-1 font-mono text-xs text-fg-soft">
                {owner.label} · {titles.filter((t) => t.owners.has(owner.id)).length}
              </li>
            ))}
          </ul>
          <p className="text-fg-soft" aria-live="polite">
            {everyoneCount > 0
              ? `${everyoneCount} ${everyoneCount === 1 ? "title is" : "titles are"} on every list.`
              : "Nothing is on every list yet, so start with the titles on most."}
          </p>
        </div>
        <div className="flex flex-col items-start gap-3 sm:items-end">
          <div className="flex flex-wrap gap-2">
            {/* The deck follows the page: titles on everyone's list first, then most lists, then the rest. */}
            <StartVote keys={groups.flatMap((group) => group.items.map((item) => item.key))} lists={owners.length} />
          </div>
          <ShareButton
            title="Our lists"
            path={withMine}
            text={`Compare our lists on Cue and pick something to watch`}
            label="Share with my list added"
            className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-fg px-5 font-semibold text-bg transition-transform duration-200 ease-out-expo hover:scale-103 active:scale-95"
          />
          {lists.length < MAX_LISTS && <AddList lists={lists} />}
        </div>
      </div>

      {groups
        .filter((group) => group.items.length > 0)
        .map((group) => (
          <Section key={group.id} id={group.id} title={group.title} action={<SaveAll items={group.items} />}>
            <MediaGrid items={group.items} badges={badges} showNotForMe />
          </Section>
        ))}
    </div>
  );
}

function SingleList({
  list,
  badges,
  streaming,
}: {
  list: ResolvedList;
  badges: Record<string, ReactNode>;
  streaming: ReturnType<typeof useMyStreaming>;
}) {
  const onYours = list.items.filter((item) => (streaming?.titles[item.key]?.length ?? 0) > 0).length;
  return (
    <Section
      id="list"
      as="h1"
      title={listTitle(list.name)}
      action={
        <div className="flex flex-wrap gap-2">
          <SaveAll items={list.items} />
          <StartVote keys={list.items.map((item) => item.key)} lists={1} />
        </div>
      }
    >
      <p className="-mt-2 text-fg-soft">
        {list.items.length} {list.items.length === 1 ? "film or series" : "films and series"}
        {streaming?.hasServices && `, ${onYours} on your services`}. Save some to your list and this page compares the two.
      </p>
      {/* The cards' titles are h3s, so they need an h2 between them and the list's h1. */}
      <h2 className="sr-only">Titles</h2>
      <MediaGrid items={list.items} badges={badges} showNotForMe priority />
    </Section>
  );
}

/** Paste another person's list link to add it to the comparison (or, with no lists, to start one). */
export function AddList({ lists, placeholder = "Paste another list link" }: { lists: ResolvedList[]; placeholder?: string }) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  // Unique per instance: Next keeps the previous list page mounted (hidden) after navigating, so a
  // fixed id would appear twice and the label could point at the hidden input.
  const inputId = useId();
  const errorId = `${inputId}-error`;

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    let added: SharedList[] = [];
    try {
      added = listsInUrl(new URL(value.trim(), window.location.origin));
    } catch {
      added = [];
    }
    if (added.length === 0) {
      setError("That doesn't look like a Cue list link.");
      return;
    }
    setError(null);
    setValue("");
    const href = listHref(
      [
        ...lists.map((list) => ({ name: list.name, keys: list.items.map((item) => item.key) })),
        ...added.map((list) => ({ name: list.name, keys: list.titles.map((t) => t.key) })),
      ].slice(0, MAX_LISTS),
    );
    startTransition(() => router.push(href, { scroll: false }));
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col items-start gap-1.5 sm:items-end">
      <div className="flex w-full items-center gap-1.5 rounded-full border border-line bg-surface p-1.5 pl-4 sm:w-auto">
        <label htmlFor={inputId} className="sr-only">
          Another list link
        </label>
        <input
          id={inputId}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={placeholder}
          className="min-h-9 min-w-0 flex-1 bg-transparent text-fg outline-none placeholder:text-muted sm:w-56 sm:flex-none"
          aria-invalid={error !== null}
          aria-describedby={error ? errorId : undefined}
        />
        <button
          type="submit"
          disabled={pending || !value.trim()}
          className="flex min-h-9 cursor-pointer items-center gap-2 rounded-full border border-line-strong px-4 font-medium transition-colors duration-300 hover:border-fg/40 disabled:cursor-default disabled:opacity-60"
        >
          {pending ? <Spinner size={14} /> : <PlusIcon size={14} />}
          Add
        </button>
      </div>
      {error && (
        <p id={errorId} role="alert" className="text-meta text-accent-soft">
          {error}
        </p>
      )}
    </form>
  );
}

function SaveAll({ items }: { items: MediaItem[] }) {
  const { ready, isSaved, addAll } = useWatchlist();
  const unsaved = items.filter((item) => !isSaved(item.key));
  if (ready && unsaved.length === 0) {
    return (
      <p className="flex items-center gap-2 font-mono text-xs text-muted">
        <CheckIcon size={14} className="text-accent" /> All on your list
      </p>
    );
  }

  return (
    <button
      type="button"
      onClick={() => addAll(unsaved)}
      disabled={!ready}
      className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-line-strong bg-surface px-5 font-semibold transition-[transform,border-color] duration-300 ease-out-expo hover:scale-103 hover:border-fg/40 active:scale-95 disabled:cursor-default disabled:opacity-70"
    >
      <PlusIcon />
      {unsaved.length < items.length ? `Save ${unsaved.length} new` : "Save all"}
    </button>
  );
}
