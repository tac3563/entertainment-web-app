"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { SearchIcon } from "@/components/icons";
import { Spinner } from "@/components/spinner";
import { clearRecentSearches, readRecentSearches, rememberSearch } from "@/lib/recent-searches";

// The query lives in the URL so results can be shared and survive a refresh.
export function SearchBox() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const inputRef = useRef<HTMLInputElement>(null);
  const onSearchPage = pathname === "/search";
  const urlQuery = onSearchPage ? (searchParams.get("q") ?? "") : "";
  const [value, setValue] = useState(urlQuery);
  const [isPending, startTransition] = useTransition();
  // Recent searches, read when the box gets focus (localStorage isn't there during render on the server).
  const [recent, setRecent] = useState<string[]>([]);
  const [showRecent, setShowRecent] = useState(false);
  const recentId = useId();
  const recentOpen = showRecent && value.trim() === "" && recent.length > 0;

  // Follow the URL when it changes from outside (back button, leaving /search), but not
  // when it's catching up with our own debounced update, or it would overwrite newer typing.
  const [syncedQuery, setSyncedQuery] = useState(urlQuery);
  const [pushedQuery, setPushedQuery] = useState(urlQuery);
  if (urlQuery !== syncedQuery) {
    setSyncedQuery(urlQuery);
    if (urlQuery !== pushedQuery) setValue(urlQuery);
  }

  useEffect(() => {
    const next = value.trim();
    if (next === urlQuery) return;
    if (!next && !onSearchPage) return;

    const timer = setTimeout(() => {
      setPushedQuery(next);
      const href = next ? `/search?q=${encodeURIComponent(next)}` : "/search";
      startTransition(() => {
        if (onSearchPage) router.replace(href, { scroll: false });
        else router.push(href);
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [value, urlQuery, onSearchPage, router]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      // ⌘K or Ctrl+K from anywhere, like most apps' search; "/" when you're not typing in a field.
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        inputRef.current?.focus();
        return;
      }
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))) {
        return;
      }
      event.preventDefault();
      inputRef.current?.focus();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  function goTo(query: string) {
    setValue(query);
    setPushedQuery(query);
    setRecent(rememberSearch(query));
    setShowRecent(false);
    startTransition(() => router.push(`/search?q=${encodeURIComponent(query)}`));
    inputRef.current?.focus();
  }

  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        if (value.trim()) setRecent(rememberSearch(value));
      }}
      onFocus={() => {
        setRecent(readRecentSearches());
        setShowRecent(true);
      }}
      onBlur={(event) => {
        // Focus moving to one of the recent searches stays "inside" the box.
        if (event.currentTarget.contains(event.relatedTarget)) return;
        setShowRecent(false);
        if (onSearchPage && value.trim()) rememberSearch(value);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && recentOpen) {
          setShowRecent(false);
          inputRef.current?.focus();
        }
      }}
      className="relative flex w-full items-center gap-2.5 rounded-full border border-line-strong bg-surface px-3.5 py-2.5 transition-colors focus-within:border-accent"
    >
      {isPending ? <Spinner size={18} label="Searching" className="text-accent" /> : <SearchIcon className="text-muted" />}
      <label htmlFor="site-search" className="sr-only">
        Search films, TV and people
      </label>
      <input
        ref={inputRef}
        id="site-search"
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Search films, TV and people"
        autoComplete="off"
        className="min-w-0 flex-1 bg-transparent text-fg outline-none placeholder:text-muted"
      />
      <kbd className="hidden rounded-md border border-line-strong px-1.5 font-mono text-xs text-muted sm:block" aria-hidden>
        /
      </kbd>
      <div
        role="region"
        aria-labelledby={recentId}
        hidden={!recentOpen}
        className="absolute top-full right-0 left-0 z-30 mt-2 animate-fade-in rounded-3xl border border-line-strong bg-surface p-2 shadow-2xl shadow-bg"
      >
        <div className="flex items-center justify-between px-3.5 pt-1.5 pb-1">
          <p id={recentId} className="font-mono text-xs text-muted">
            Recent searches
          </p>
          <button
            type="button"
            onClick={() => {
              clearRecentSearches();
              setRecent([]);
              inputRef.current?.focus();
            }}
            className="cursor-pointer font-mono text-xs text-accent hover:text-accent-soft"
          >
            Clear
          </button>
        </div>
        <ul>
          {recent.map((query) => (
            <li key={query}>
              <button
                type="button"
                onClick={() => goTo(query)}
                className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-2xl px-3.5 text-left text-fg-soft transition-colors hover:bg-raised hover:text-fg"
              >
                <SearchIcon size={14} className="flex-none text-muted" />
                <span className="truncate">{query}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </form>
  );
}

export function SearchBoxSkeleton() {
  return <div className="h-[46px] w-full rounded-full border border-line-strong bg-surface" aria-hidden />;
}
