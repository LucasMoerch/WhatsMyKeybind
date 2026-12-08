import { useMemo } from 'react';
import { grouped, typeable } from '../domain/typeable';
import type { Layout, SymbolEntry } from '../domain/types';
import { SymbolButton } from './SymbolShelf';

interface Props {
  layout: Layout;
  symbols: SymbolEntry[];
  /** Letters of the keyboard's own language, shown at the top of their group. */
  first: readonly string[];
  current: string | undefined;
  onPick(c: string): void;
}

export default function FullList({ layout, symbols, first, current, onPick }: Props) {
  const groups = useMemo(() => {
    const all = grouped(typeable(layout), symbols);
    return all.map((g) => ({ ...g, chars: [...first.filter((c) => g.chars.includes(c)), ...g.chars.filter((c) => !first.includes(c))] }));
  }, [layout, symbols, first]);
  const name = (c: string) => symbols.find((s) => s.c === c)?.n.toLowerCase();
  return (
    <div className="flex flex-col gap-4 border-2 border-dashed border-ink p-2 sm:p-4">
      {groups.map(({ group, chars }, g) => (
        <div key={group} role="group" aria-label={group} className="flex flex-col gap-2">
          <h3 className="m-0 font-hand text-2xl font-bold text-mark">{group}</h3>
          <div className="flex flex-wrap gap-1.5">
            {chars.map((c, i) => (
              // Each symbol pops out a moment after the one before, group by group,
              // capped so a long list is still all there within half a second.
              <span key={c} title={name(c)} className="pop-out" style={{ animationDelay: `${Math.min(g * 60 + i * 8, 500)}ms` }}>
                <SymbolButton c={c} on={c === current} onPick={onPick} label={name(c) ? `${c} ${name(c)}` : undefined} />
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
