/** Thin circles that share one center. Decorative. */
export function Rings({ className }: { className?: string | undefined }) {
  return (
    <svg className={className} viewBox="0 0 800 800" fill="none" aria-hidden="true" focusable="false">
      {[80, 160, 240, 320, 399].map((radius) => (
        <circle key={radius} cx="400" cy="400" r={radius} stroke="var(--ring)" strokeWidth="1.5" />
      ))}
    </svg>
  );
}
