import { useDeferredValue, useMemo, useState } from 'react';
import { searchSymbols } from '../domain/symbols';
import { CATEGORIES, type SymbolEntry, type SymbolsIndex } from '../domain/types';

interface Props {
  index: SymbolsIndex;
  onSelect(entry: SymbolEntry): void;
  selected?: string | null;
}

// The characters people come here for most often, one tap away.
const QUICK = ['@', '{', '}', '[', ']', '|', '\\', '~', '`', '^', '€', '$', '#'];

export function SymbolSearch({ index, onSelect, selected }: Props) {
  const [query, setQuery] = useState('');
  const deferred = useDeferredValue(query);
  const results = useMemo(() => searchSymbols(index, deferred, 48), [index, deferred]);
  const byChar = useMemo(() => new Map(index.map((s) => [s.c, s])), [index]);

  return (
    <div className="space-y-4">
      <label className="block">
        <span className="sr-only">Find a symbol</span>
        <input
          type="search"
          aria-label="Find a symbol"
          className="block w-full rounded-2xl border-2 border-ink bg-card px-5 py-4 text-xl font-semibold text-ink shadow-[6px_6px_0_0_var(--ink)] placeholder:font-normal placeholder:text-ink-2/70 focus:shadow-[6px_6px_0_0_var(--accent)] focus:outline-none sm:text-3xl"
          value={query}
          placeholder="What do you want to type?"
          autoComplete="off"
          spellCheck={false}
          autoFocus
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              const first = searchSymbols(index, e.currentTarget.value, 1)[0];
              if (first) onSelect(first);
            }
          }}
        />
      </label>
      {!deferred.trim() && (
        <div className="flex flex-wrap items-center gap-2" aria-label="Popular symbols">
          {QUICK.map((c) => {
            const entry = byChar.get(c);
            if (!entry) return null;
            return (
              <button
                key={c}
                type="button"
                aria-label={`${c} ${entry.n}`}
                aria-pressed={selected === c}
                onClick={() => onSelect(entry)}
                className={`cap cap-sm font-mono ${selected === c ? 'cap-target' : ''}`}
              >
                {c}
              </button>
            );
          })}
        </div>
      )}
      {deferred.trim() && (
        <ul className="grid max-h-60 grid-cols-[repeat(auto-fill,minmax(4.25rem,1fr))] gap-2 overflow-y-auto p-1" aria-label="Search results">
          {results.length === 0 && <li className="col-span-full text-sm text-ink-2">No match. Paste the character itself to look it up.</li>}
          {results.map((s) => (
            <li key={s.cp}>
              <button
                type="button"
                aria-label={`${s.c} ${s.n}`}
                aria-pressed={selected === s.c}
                title={`${s.n} (U+${s.cp})`}
                onClick={() => onSelect(s)}
                className="flex w-full flex-col items-center rounded-xl border border-line bg-card p-1.5 transition-transform hover:-translate-y-0.5 hover:border-ink aria-pressed:border-accent aria-pressed:bg-accent-soft"
              >
                <span className="text-2xl leading-8">{s.c}</span>
                <span className="font-mono text-[10px] text-ink-2">U+{s.cp}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-1.5" aria-label="Categories">
        {CATEGORIES.map((c) => (
          <button key={c} type="button" onClick={() => setQuery(c)} className="chip text-xs text-ink-2 hover:text-ink">
            {c}
          </button>
        ))}
      </div>
    </div>
  );
}
