import { useEffect, useLayoutEffect, useRef } from 'react';

/** The right end of the keyboard: Backspace, the key next to Enter, and Enter itself. */
export function EnterPicture({ wide, className = 'h-14' }: { wide: boolean; className?: string }) {
  const k = { fill: 'none', className: 'stroke-ink', strokeWidth: 2 } as const;
  return (
    <svg viewBox="0 0 120 72" className={`mx-auto mb-1 block w-auto ${className}`} aria-hidden="true">
      <rect x="40" y="2" width="78" height="20" rx="4" {...k} />
      {/* Names on the two keys everyone can find, so the pictures read as a keyboard. */}
      <text x="79" y="16" textAnchor="middle" fontSize="10" className="fill-ink">
        Backspace
      </text>
      {wide ? (
        <>
          <rect x="62" y="26" width="56" height="20" rx="4" {...k} className="fill-ask stroke-ink" />
          <rect x="44" y="50" width="74" height="20" rx="4" {...k} className="fill-hi stroke-ink" />
        </>
      ) : (
        <>
          <path d="M84 26h30q4 0 4 4v36q0 4-4 4h-22q-4 0-4-4v-16h-4q-4 0-4-4v-16q0-4 4-4z" {...k} className="fill-hi stroke-ink" />
          <rect x="60" y="50" width="22" height="20" rx="4" {...k} className="fill-ask stroke-ink" />
        </>
      )}
      <text x={wide ? 81 : 103} y="64" textAnchor="middle" fontSize="10" className="fill-ink">
        Enter
      </text>
    </svg>
  );
}

/** 1 or 2 picks the tall or the wide Enter without the mouse. */
export function useOneOrTwo(onAnswer: (wide: boolean) => void) {
  // Added once, reading the latest callback: re-adding per render drops real presses
  // (see the note in Onboarding).
  const latest = useRef(onAnswer);
  // Both are layout effects so the listener is there as soon as the question is on
  // screen. With plain effects there was a short gap after the first paint where a
  // quick press of 1 or 2 went nowhere (and the unit test for it failed now and then).
  useLayoutEffect(() => {
    latest.current = onAnswer;
  });
  // Matched on the physical key, so it works on
  // keyboards like French where the digits need Shift.
  useLayoutEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select, [contenteditable]')) return;
      const n = /^(?:Digit|Numpad)([12])$/.exec(e.code)?.[1];
      if (!n) return;
      e.preventDefault();
      latest.current(n === '2');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

/**
 * Moves focus to a view's heading when it appears. The view it replaced took the
 * focused element with it, and without this a keyboard or screen reader user is
 * left at the top of the page with no word about what changed.
 */
export function useFocusOnMount<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => ref.current?.focus({ preventScroll: true }), []);
  return ref;
}

/**
 * The left end of the bottom letter row. ISO boards squeeze an extra key between a
 * short Shift and Z; ANSI boards give that room to Shift.
 */
export function ShiftPicture({ iso, className = 'h-14' }: { iso: boolean; className?: string }) {
  const k = { strokeWidth: 2 } as const;
  const shiftW = iso ? 30 : 56;
  const z = shiftW + 4 + (iso ? 26 : 0);
  return (
    // Starts left of zero so the picture clears the big 1 and 2 in the corner of each card.
    <svg viewBox="-22 0 142 48" className={`mx-auto mb-1 block w-auto ${className}`} aria-hidden="true">
      <rect x="2" y="2" width={shiftW} height="20" rx="4" {...k} className="fill-hi stroke-ink" />
      <text x={2 + shiftW / 2} y="16" textAnchor="middle" fontSize="10" className="fill-ink">
        Shift
      </text>
      {iso && <rect x={shiftW + 6} y="2" width="22" height="20" rx="4" {...k} className="fill-ask stroke-ink" />}
      {['Z', 'X'].map((l, i) => (
        <g key={l}>
          <rect x={z + 2 + i * 26} y="2" width="22" height="20" rx="4" fill="none" {...k} className="stroke-ink" />
          <text x={z + 13 + i * 26} y="16" textAnchor="middle" fontSize="10" className="fill-ink">
            {l}
          </text>
        </g>
      ))}
      <rect x="2" y="26" width="26" height="20" rx="4" fill="none" {...k} className="stroke-ink" />
      <text x="15" y="40" textAnchor="middle" fontSize="10" className="fill-ink">
        Ctrl
      </text>
    </svg>
  );
}

interface Option {
  picture: React.ReactNode;
  label: string;
}

/** One question, two pictures to pick from, and 1 or 2 on the keyboard as a shortcut. */
function PictureQuestion({ step, look, options, onAnswer }: { step: string; look: string; options: [Option, Option]; onAnswer(second: boolean): void }) {
  useOneOrTwo(onAnswer);
  const heading = useFocusOnMount<HTMLHeadingElement>();
  return (
    <section aria-labelledby="enter-heading" className="flex flex-1 flex-col gap-6">
      <span className="text-[15px] tracking-[0.18em] uppercase">{step}</span>
      <div className="flex flex-col gap-2">
        <h2 id="enter-heading" ref={heading} tabIndex={-1} className="m-0 text-4xl outline-none leading-snug font-normal sm:text-5xl">
          Which one looks like yours?
        </h2>
        <p className="m-0 font-ui text-base">{look} Click one, or press 1 or 2.</p>
      </div>
      <div className="flex flex-wrap gap-6">
        {options.map((o, i) => (
          <button
            key={o.label}
            type="button"
            onClick={() => onAnswer(i === 1)}
            aria-keyshortcuts={String(i + 1)}
            className="relative flex w-64 flex-col items-center gap-3 rounded-lg border-2 border-ink bg-legend p-6 hover:border-[3px] hover:border-mark hover:bg-hi"
          >
            <span aria-hidden="true" className="absolute top-2 left-4 font-hand text-4xl font-bold text-mark">
              {i + 1}
            </span>
            {o.picture}
            <span className="text-2xl">{o.label}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

/**
 * The one thing about a keyboard no browser can tell: whether Enter is tall, with
 * a key to its left, or one row wide with that key above it. Asked once, by picture.
 */
export function EnterQuestion({ onAnswer }: { onAnswer(wide: boolean): void }) {
  return (
    <PictureQuestion
      step="Nearly there"
      look="Look at the right end of your keyboard, around the Enter key."
      options={[
        { picture: <EnterPicture wide={false} className="h-28" />, label: 'Tall, two rows' },
        { picture: <EnterPicture wide className="h-28" />, label: 'Wide, one row' },
      ]}
      onAnswer={onAnswer}
    />
  );
}

/**
 * Asked only after a wide Enter: most of those boards have no key between Shift and
 * Z, and on Danish, German or French that key is where < and > live.
 */
export function ShiftQuestion({ onAnswer }: { onAnswer(hasKey: boolean): void }) {
  return (
    <PictureQuestion
      step="Last clue"
      look="Now the left end, next to Z."
      options={[
        { picture: <ShiftPicture iso className="h-20" />, label: 'A key before Z' },
        { picture: <ShiftPicture iso={false} className="h-20" />, label: 'Long Shift, then Z' },
      ]}
      onAnswer={(second) => onAnswer(!second)}
    />
  );
}
