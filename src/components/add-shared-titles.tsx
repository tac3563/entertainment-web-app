"use client";

import { useActionState } from "react";
import { addSharedTitlesAction } from "@/app/room/actions";
import { Spinner } from "@/components/spinner";

/** "Add what you can all watch": popular titles on the services everyone shares, onto the deck. */
export function AddSharedTitles({ roomId }: { roomId: string }) {
  const [state, action, pending] = useActionState(addSharedTitlesAction.bind(null, roomId), null);

  return (
    <form action={action} className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <button
        type="submit"
        disabled={pending}
        className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-line-strong px-5 font-semibold transition-[transform,border-color] duration-200 ease-out-expo hover:scale-103 hover:border-fg/40 active:scale-95 disabled:cursor-wait disabled:opacity-70"
      >
        {pending && <Spinner size={16} />}
        {pending ? "Adding…" : "Add what you can all watch"}
      </button>
      <p aria-live="polite" className="text-meta text-muted">
        {state && "added" in state
          ? state.added > 0
            ? `Added ${state.added} popular ${state.added === 1 ? "title" : "titles"} to the deck.`
            : "Everything popular you can all watch is already in the deck."
          : state && "error" in state
            ? state.error
            : ""}
      </p>
    </form>
  );
}
