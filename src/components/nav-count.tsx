/** The small count pill on a nav item, e.g. how many titles are saved. */
export function NavCount({ count, label }: { count: number; label: string }) {
  return (
    <span className="rounded-full bg-accent px-2 font-mono text-xs text-bg">
      <span className="sr-only">(</span>
      {count}
      <span className="sr-only"> {label})</span>
    </span>
  );
}
