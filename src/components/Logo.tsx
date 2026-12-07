// The keycap with an X, then the name. Kept inline rather than as an <img> so the
// wordmark uses the page's own IM Fell instead of whatever serif an image falls back to.
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 370 64" fill="none" role="img" aria-label="What's my keybind" className={className}>
      <rect x="4" y="8" width="56" height="52" rx="10" fill="#D9C08E" stroke="#4A2E14" strokeWidth="4" />
      <rect x="12" y="8" width="40" height="38" rx="7" fill="#F4E7C8" stroke="#4A2E14" strokeWidth="4" />
      <path d="M23 18 L41 36 M41 18 L23 36" stroke="#B3261E" strokeWidth="6" strokeLinecap="round" />
      <text x="76" y="44" fontFamily="'IM Fell English', Georgia, serif" fontSize="34" fill="#4A2E14">
        What's my keybind<tspan fill="#B3261E">.</tspan>
      </text>
    </svg>
  );
}
