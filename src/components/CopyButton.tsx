// Most people who look up a symbol only want it once, so every answer offers it
// to copy, whether or not their keyboard has a key for it.
import { useEffect, useState } from 'react';

export function CopyButton({ char }: { char: string }) {
  const [state, setState] = useState<{ c: string; ok: boolean } | null>(null);
  const shown = state?.c === char ? state : null;
  useEffect(() => {
    if (!shown?.ok) return;
    const t = setTimeout(() => setState(null), 2500);
    return () => clearTimeout(t);
  }, [shown]);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={() => {
          // Wrapped so a browser without navigator.clipboard ends up in catch too.
          Promise.resolve()
            .then(() => navigator.clipboard.writeText(char))
            .then(() => setState({ c: char, ok: true }))
            // No clipboard access (old browser, or not https): show it to select by hand.
            .catch(() => setState({ c: char, ok: false }));
        }}
        className="rounded-lg bg-ink px-4 py-2 font-ui text-sm font-semibold text-legend hover:bg-mark"
      >
        Copy {char}
      </button>
      <span role="status" className="font-hand text-2xl font-bold text-mark">
        {shown?.ok ? 'Copied!' : ''}
      </span>
      {shown && !shown.ok && (
        <span className="font-ui text-sm">
          Select it here and copy: <span className="select-all font-fell text-2xl">{char}</span>
        </span>
      )}
    </div>
  );
}
