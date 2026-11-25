import { useDeferredValue, useMemo, useState } from 'react';
import { searchSymbols } from '../domain/symbols';
import { CATEGORIES, type SymbolEntry, type SymbolsIndex } from '../domain/types';
import { fieldClass } from './ui';

interface Props {
  index: SymbolsIndex;
  onSelect(entry: SymbolEntry): void;
  selected?: string | null;
}

export function SymbolSearch({ index, onSelect, selected }: Props) {
  const [query, setQuery] = useState('');
  const deferred = useDeferredValue(query);
  const results = useMemo(() => searchSymbols(index, deferred, 48), [index, deferred]);

  return (
    <div className="space-y-2">
      <label className="block text-sm">
        Find a symbol
        <input
          type="search"
          className={fieldClass}
          value={query}
          placeholder="Type @, “curly”, “snabel-a”, U+00E9 or a category"
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              const first = searchSymbols(index, e.currentTarget.value, 1)[0];
              if (first) onSelect(first);
            }
          }}
        />
      </label>
      <div className="flex flex-wrap gap-1" aria-label="Categories">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setQuery(c)}
            className="rounded-full border border-slate-300 px-2 py-0.5 text-xs hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-sky-500 dark:border-slate-600 dark:hover:bg-slate-800"
          >
            {c}
          </button>
        ))}
      </div>
      {deferred.trim() && (
        <ul className="grid max-h-64 grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-1 overflow-y-auto" aria-label="Search results">
          {results.length === 0 && <li className="col-span-full text-sm text-slate-500">No match. Paste the character itself to look it up.</li>}
          {results.map((s) => (
            <li key={s.cp}>
              <button
                type="button"
                aria-label={`${s.c} ${s.n}`}
                aria-pressed={selected === s.c}
                title={`${s.n} (U+${s.cp})`}
                onClick={() => onSelect(s)}
                className="flex w-full flex-col items-center rounded-md border border-slate-200 p-1 hover:border-sky-400 focus-visible:outline-2 focus-visible:outline-sky-500 aria-pressed:border-sky-500 aria-pressed:bg-sky-50 dark:border-slate-700 dark:aria-pressed:bg-sky-950"
              >
                <span className="text-xl leading-7">{s.c}</span>
                <span className="font-mono text-[10px] text-slate-500">U+{s.cp}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
