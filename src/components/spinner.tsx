type SpinnerProps = {
  size?: number;
  className?: string;
  /** Announced to screen readers. Leave out when nearby text already says what's loading. */
  label?: string;
};

/** A thin ring that spins. With reduced motion it stays still, which still reads as "busy". */
export function Spinner({ size = 16, className = "", label }: SpinnerProps) {
  return (
    <span role={label ? "status" : undefined} className={`inline-grid place-items-center ${className}`}>
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className="animate-spin" aria-hidden>
        <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeOpacity="0.2" strokeWidth="2.5" />
        <path d="M21.5 12A9.5 9.5 0 0 0 12 2.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
      {label && <span className="sr-only">{label}</span>}
    </span>
  );
}
