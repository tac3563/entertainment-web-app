"use client";

import { useActionState, useState } from "react";
import { joinRoomAction } from "@/app/room/actions";
import { ListSelect } from "@/components/list-select";
import { Spinner } from "@/components/spinner";
import { useWatchlist } from "@/hooks/use-watchlist";

const NAME_KEY = "cue-name";

function readName() {
  try {
    return localStorage.getItem(NAME_KEY) ?? "";
  } catch {
    return "";
  }
}

/** Join with a name, and optionally put your own list into the pool. */
export function JoinRoom({ roomId }: { roomId: string }) {
  const { ready, lists, activeList, itemsIn } = useWatchlist();
  const [name, setName] = useState<string | null>(null);
  const [listId, setListId] = useState<string | null>(null);
  const list = lists.find((l) => l.id === listId) ?? activeList ?? lists[0];
  const items = list ? itemsIn(list.id) : [];
  const [state, action, pending] = useActionState(joinRoomAction.bind(null, roomId), null);
  // Read once the browser takes over (this also renders on the server).
  const value = name ?? (ready ? readName() : "");

  return (
    <form action={action} className="flex w-full max-w-md flex-col gap-5 rounded-3xl border border-line bg-surface p-6">
      <label className="flex flex-col gap-1.5">
        <span className="font-mono text-xs text-muted">Your name</span>
        <input
          name="name"
          value={value}
          onChange={(event) => {
            setName(event.target.value);
            try {
              localStorage.setItem(NAME_KEY, event.target.value);
            } catch {
              // Not remembered, but joining still works.
            }
          }}
          required
          maxLength={30}
          autoComplete="given-name"
          className="min-h-12 rounded-2xl border border-line-strong bg-bg px-4 text-fg outline-none focus:border-accent"
        />
      </label>

      {ready && list && lists.length > 1 && (
        <ListSelect lists={lists} value={list.id} onChange={setListId} label="Your list" />
      )}

      {ready && items.length > 0 && (
        <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line-strong bg-raised p-3.5 has-checked:border-accent has-checked:bg-accent/10">
          <input type="checkbox" name="addMine" defaultChecked className="mt-1 accent-[var(--color-accent)]" />
          <span className="flex flex-col gap-0.5">
            <span className="font-semibold">Add my list too</span>
            <span className="text-[13px] text-muted">
              Your {items.length} saved {items.length === 1 ? "title goes" : "titles go"} into the vote.
            </span>
          </span>
          {items.map((item) => (
            <input key={item.key} type="hidden" name="key" value={item.key} />
          ))}
        </label>
      )}

      {state?.error && (
        <p role="alert" className="text-accent-soft">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="flex min-h-12 cursor-pointer items-center justify-center gap-2.5 rounded-full bg-accent px-6 font-semibold text-bg transition-transform duration-200 ease-out-expo hover:scale-[1.02] active:scale-95 disabled:cursor-wait disabled:opacity-70"
      >
        {pending && <Spinner size={16} />}
        {pending ? "Joining…" : "Join the vote"}
      </button>
    </form>
  );
}
