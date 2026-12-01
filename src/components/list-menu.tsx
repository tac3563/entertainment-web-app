"use client";

import { type ReactNode, useState } from "react";
import { CheckIcon, ChevronDownIcon, PlusIcon } from "@/components/icons";
import { useDisclosure } from "@/hooks/use-disclosure";
import { useWatchlist } from "@/hooks/use-watchlist";
import { MAX_LIST_NAME, MAX_LISTS, type MyList } from "@/lib/my-lists";

type Mode = "pick" | "new" | "rename" | "delete";

/**
 * The dropdown on My cue: switch the active list (which the nav counts and one-tap saves go to), and
 * make, rename or delete lists.
 */
export function ListMenu({ open }: { open: MyList }) {
  const { lists, setActiveList, createList, renameList, deleteList } = useWatchlist();
  const [mode, setMode] = useState<Mode>("pick");
  const menu = useDisclosure({ focusKey: mode });
  const { expanded, buttonProps, panelProps } = menu;
  const isDefault = open.id === lists[0]?.id;

  function close() {
    menu.close();
    setMode("pick");
  }

  function submitName(formData: FormData) {
    const name = String(formData.get("name") ?? "");
    if (mode === "new") {
      const id = createList(name);
      if (!id) return;
      setActiveList(id);
      close();
      return;
    }
    renameList(open.id, name);
    close();
  }

  function confirmDelete() {
    deleteList(open.id);
    close();
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          if (expanded) return close();
          setMode("pick");
          menu.open();
        }}
        {...buttonProps}
        aria-label={`List: ${open.name}. Switch or manage lists`}
        className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-line-strong bg-surface pr-3.5 pl-5 font-semibold transition-colors duration-300 hover:border-fg/40"
      >
        {open.name}
        <ChevronDownIcon className={`text-muted transition-transform duration-300 ${expanded ? "rotate-180" : ""}`} />
      </button>

      <div
        {...panelProps}
        className="absolute top-full left-0 z-30 mt-2 w-[min(320px,calc(100vw-32px))] animate-fade-in rounded-3xl border border-line-strong bg-surface p-2 shadow-2xl shadow-bg"
      >
        {mode === "pick" && (
          <>
            <ul aria-label="Your lists" className="flex flex-col">
              {lists.map((list) => {
                const current = list.id === open.id;
                return (
                  <li key={list.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveList(list.id);
                        close();
                      }}
                      aria-current={current ? "true" : undefined}
                      className={`flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-2xl px-3.5 text-left transition-colors hover:bg-raised ${current ? "text-fg" : "text-fg-soft"}`}
                    >
                      <span className="grid w-4 place-items-center text-accent">{current && <CheckIcon size={14} />}</span>
                      <span className="min-w-0 flex-1 truncate font-medium">{list.name}</span>
                      <span className="font-mono text-xs text-muted">{list.keys.length}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className="mt-2 flex flex-col border-t border-line pt-2">
              {lists.length < MAX_LISTS && (
                <MenuButton onClick={() => setMode("new")}>
                  <PlusIcon size={14} /> New list
                </MenuButton>
              )}
              <MenuButton onClick={() => setMode("rename")}>Rename &ldquo;{open.name}&rdquo;</MenuButton>
              {!isDefault && <MenuButton onClick={() => setMode("delete")}>Delete &ldquo;{open.name}&rdquo;</MenuButton>}
            </div>
          </>
        )}

        {(mode === "new" || mode === "rename") && (
          <form action={submitName} className="flex flex-col gap-3 p-2">
            <label className="flex flex-col gap-1.5">
              <span className="font-mono text-xs text-muted">{mode === "new" ? "New list" : "Rename list"}</span>
              <input
                name="name"
                data-autofocus
                defaultValue={mode === "rename" ? open.name : ""}
                placeholder={mode === "new" ? "e.g. With Sam, Family" : undefined}
                required
                maxLength={MAX_LIST_NAME}
                autoComplete="off"
                className="min-h-11 rounded-2xl border border-line-strong bg-bg px-4 text-fg outline-none focus:border-accent"
              />
            </label>
            <FormButtons submit={mode === "new" ? "Create list" : "Save"} onCancel={() => setMode("pick")} />
          </form>
        )}

        {mode === "delete" && (
          <div className="flex flex-col gap-3 p-2">
            <p className="text-fg-soft">
              Delete &ldquo;{open.name}&rdquo;? Titles on your other lists stay there.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                data-autofocus
                onClick={confirmDelete}
                className="flex min-h-10 flex-1 cursor-pointer items-center justify-center rounded-full bg-fg px-4 font-semibold text-bg"
              >
                Delete list
              </button>
              <button
                type="button"
                onClick={() => setMode("pick")}
                className="flex min-h-10 flex-1 cursor-pointer items-center justify-center rounded-full border border-line-strong px-4 font-medium"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function MenuButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-11 cursor-pointer items-center gap-2 rounded-2xl px-3.5 text-left font-medium text-fg-soft transition-colors hover:bg-raised hover:text-fg"
    >
      {children}
    </button>
  );
}

function FormButtons({ submit, onCancel }: { submit: string; onCancel: () => void }) {
  return (
    <div className="flex gap-2">
      <button
        type="submit"
        className="flex min-h-10 flex-1 cursor-pointer items-center justify-center rounded-full bg-fg px-4 font-semibold text-bg"
      >
        {submit}
      </button>
      <button
        type="button"
        onClick={onCancel}
        className="flex min-h-10 flex-1 cursor-pointer items-center justify-center rounded-full border border-line-strong px-4 font-medium"
      >
        Cancel
      </button>
    </div>
  );
}
