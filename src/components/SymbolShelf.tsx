// Buttons for symbols, for when you can't type the one you're looking for. The
// letters your own keyboard has come first, then what people ask about most, and
// behind one button everything else the keyboard can type.
import { useMemo, useState } from 'react';
import { grouped, MATH, ownLetters, POPULAR, typeable } from '../domain/typeable';
import type { Layout, SymbolEntry } from '../domain/types';
// Not lazy: it is tiny, and waiting for it would show a loading line where the
// symbols should be unfolding.
import FullList from './FullList';

export function SymbolButton({ c, on, onPick, label }: { c: string; on: boolean; onPick(c: string): void; label?: string }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={label}
      onClick={() => onPick(c)}
      className={`h-11 min-w-11 rounded-[8px_12px_9px_11px] px-2 text-2xl leading-none ${on ? 'border-[3px] border-mark bg-hi' : 'border-2 border-ink bg-legend hover:bg-hi'}`}
    >
      {c}
    </button>
  );
}

interface Props {
  layout: Layout;
  symbols: SymbolEntry[] | undefined;
  current: string | undefined;
  onPick(c: string): void;
}

export function SymbolShelf({ layout, symbols, current, onPick }: Props) {
  const [open, setOpen] = useState(false);
  const own = useMemo(() => ownLetters(layout), [layout]);
  const popular = [...own, ...POPULAR.filter((c) => !own.includes(c))];
  // The glyph alone reads as nothing for ` or ´ on a screen reader, so the name goes with it.
  const label = (c: string) => {
    const n = symbols?.find((s) => s.c === c)?.n;
    return n ? `${c} ${n.toLowerCase()}` : undefined;
  };
  const count = useMemo(() => grouped(typeable(layout), symbols ?? []).reduce((n, g) => n + g.chars.length, 0), [layout, symbols]);
  return (
    <section aria-label="Pick a symbol" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-[15px] tracking-[0.18em] uppercase">Popular</span>
        {popular.map((c) => (
          <SymbolButton key={c} c={c} on={c === current} onPick={onPick} label={label(c)} />
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-[15px] tracking-[0.18em] uppercase">Math</span>
        {MATH.map((c) => (
          <SymbolButton key={c} c={c} on={c === current} onPick={onPick} label={label(c)} />
        ))}
      </div>
    {/* Most people never scroll past a row of buttons, so the way into the rest gets
        a line of its own, big enough to read as the next thing to do. */}
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex min-h-14 items-center gap-2.5 self-start py-1 text-left text-[22px] sm:text-[26px] underline decoration-dashed decoration-2 underline-offset-[6px] hover:text-mark"
      >
        <span>
          All {count} symbols this keyboard can{' '}
          <span className="whitespace-nowrap">
            type
            <svg viewBox="0 0 16 16" aria-hidden="true" className={`ml-2 inline-block h-6 w-6 align-middle transition-transform duration-300 motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}>
              <path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        </span>
      </button>
{open && (
        <FullList layout={layout} symbols={symbols ?? []} first={own} current={current} onPick={onPick} />
      )}
    </section>
  );
}
