"use client";

import { useActionState, useId, useRef, useState } from "react";
import { startRoom } from "@/app/room/actions";
import { CloseIcon } from "@/components/icons";
import { Spinner } from "@/components/spinner";

const NAME_KEY = "cue-name";

function readName() {
  try {
    return localStorage.getItem(NAME_KEY) ?? "";
  } catch {
    return "";
  }
}

type StartVoteProps = {
  /** Button text. Defaults to "Vote on these together". */
  label?: string;
  /** Classes for the button that opens the dialog, when it shouldn't be the accent pill. */
  buttonClassName?: string;
} & (
  | {
      /** Title keys in the order the deck should show them: most-wanted first. */
      keys: string[];
      /** How many people's lists the pool came from, for the copy. */
      lists: number;
    }
  /** No titles of your own: the server fills the deck with what's popular on your services. */
  | { popular: true }
);

const BUTTON_CLASSES =
  "flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-accent px-5 font-semibold text-bg transition-transform duration-200 ease-out-expo hover:scale-103 active:scale-95";

/** "Vote on these together": names you, picks the match rule, and starts a room. */
export function StartVote({ label = "Vote on these together", buttonClassName = BUTTON_CLASSES, ...pool }: StartVoteProps) {
  const keys = "keys" in pool ? pool.keys : [];
  const dialog = useRef<HTMLDialogElement>(null);
  // Filled in when the dialog opens: this also renders on the server, which has no localStorage.
  const [name, setName] = useState("");
  const [state, action, pending] = useActionState(startRoom, null);
  const titleId = useId();

  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (!name) setName(readName());
          dialog.current?.showModal();
        }}
        aria-haspopup="dialog"
        className={buttonClassName}
      >
        {label}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
        className="m-auto w-[min(460px,calc(100vw-32px))] animate-fade-in rounded-3xl border border-line-strong bg-surface p-0 text-fg backdrop:bg-bg/80 backdrop:backdrop-blur-sm"
      >
        <form action={action} className="flex flex-col gap-5 p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-1.5">
              <h2 id={titleId} className="font-display text-2xl font-bold tracking-heading">
                Vote together
              </h2>
              <p className="text-fg-soft">
                {"keys" in pool ? (
                  <>
                    Everyone votes yes or no on {keys.length} {keys.length === 1 ? "title" : "titles"}
                    {pool.lists > 1 ? ` from ${pool.lists} lists` : ""}. You only see what you agree on.
                  </>
                ) : (
                  "Everyone votes yes or no on what's popular on your services right now, and can add their own lists. You only see what you agree on."
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              aria-label="Close"
              className="grid size-10 flex-none cursor-pointer place-items-center rounded-full bg-raised transition-colors hover:bg-line-strong"
            >
              <CloseIcon size={16} />
            </button>
          </div>

          {"popular" in pool && <input type="hidden" name="source" value="popular" />}
          {keys.map((key) => (
            <input key={key} type="hidden" name="key" value={key} />
          ))}

          <label className="flex flex-col gap-1.5">
            <span className="font-mono text-xs text-muted">Your name</span>
            <input
              name="name"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                try {
                  localStorage.setItem(NAME_KEY, event.target.value);
                } catch {
                  // Not remembered, but the room still works.
                }
              }}
              required
              maxLength={30}
              autoComplete="given-name"
              className="min-h-12 rounded-2xl border border-line-strong bg-bg px-4 text-fg outline-none focus:border-accent"
            />
          </label>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1.5 font-mono text-xs text-muted">It&apos;s a match when</legend>
            <Rule value="everyone" defaultChecked title="Everyone says yes" detail="Best for two, or a group that's easy to please" />
            <Rule value="majority" title="Most of us say yes" detail="Better for bigger groups, so one no doesn't stop it" />
          </fieldset>

          {state?.error && (
            <p role="alert" className="text-accent-soft">
              {state.error}
            </p>
          )}

          <button
            type="submit"
            disabled={pending}
            className="flex min-h-12 cursor-pointer items-center justify-center gap-2.5 rounded-full bg-fg px-6 font-semibold text-bg transition-transform duration-200 ease-out-expo hover:scale-102 active:scale-95 disabled:cursor-wait disabled:opacity-70"
          >
            {pending && <Spinner size={16} />}
            {pending ? "Starting…" : "Start and get the link"}
          </button>
        </form>
      </dialog>
    </>
  );
}

function Rule({ value, title, detail, defaultChecked }: { value: string; title: string; detail: string; defaultChecked?: boolean }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line-strong bg-raised p-3.5 transition-colors has-checked:border-accent has-checked:bg-accent/10 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent">
      <input type="radio" name="rule" value={value} defaultChecked={defaultChecked} className="mt-1 accent-[var(--color-accent)]" />
      <span className="flex flex-col gap-0.5">
        <span className="font-semibold">{title}</span>
        <span className="text-meta text-muted">{detail}</span>
      </span>
    </label>
  );
}
