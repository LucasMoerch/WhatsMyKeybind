import type { KeySnapshot } from './useKeyTracker';

const LOCATIONS = ['standard', 'left', 'right', 'numpad'];

export function KeyReadout({ last }: { last: KeySnapshot | null }) {
  const cell = 'truncate rounded-lg bg-paper-2 px-2 py-1 font-mono text-sm';
  const items: [string, string, string][] = [
    ['event.code', 'tester-code', last?.code ?? '·'],
    ['event.key', 'tester-key', last ? (last.key === ' ' ? '(space)' : last.key) : '·'],
    ['event.location', 'tester-location', last ? `${last.location} ${LOCATIONS[last.location] ?? ''}` : '·'],
    ['modifiers', 'tester-modifiers', last ? last.modifiers.join(' + ') || 'none' : '·'],
  ];
  return (
    <div role="group" aria-label="Keystroke tester" className="space-y-2">
      <p className="text-sm text-ink-2">Press any key on the keyboard you are holding. It lights up above, even while you type in the search box.</p>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {items.map(([label, id, value]) => (
          <div key={id} className="min-w-0">
            <dt className="text-[11px] font-semibold tracking-wider text-ink-2 uppercase">{label}</dt>
            <dd data-testid={id} className={cell}>
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
