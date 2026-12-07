import { PLAIN } from '../domain/plain';
import type { LayoutsIndex, OS } from '../domain/types';

/** Common keyboards first by their plain names, then everything else this computer has. */
export function LanguageSelect({ index, os, value, onChange, className = '' }: { index: LayoutsIndex; os: OS; value: string; onChange(id: string): void; className?: string }) {
  const common = new Set(PLAIN.map((p) => p.ids[os]));
  const rest = index.filter((l) => l.os === os && !common.has(l.id)).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <select
      aria-label="Keyboard language"
      className={`min-w-0 flex-1 rounded-lg border-2 border-ink bg-transparent px-2.5 py-2 font-ui text-sm ${className}`}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      {PLAIN.map((p) => (
        <option key={p.name} value={p.ids[os]}>
          {p.name}
        </option>
      ))}
      <optgroup label="More">
        {rest.map((l) => (
          <option key={l.id} value={l.id}>
            {l.name}
          </option>
        ))}
      </optgroup>
    </select>
  );
}
