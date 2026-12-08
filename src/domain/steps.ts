// Turns a resolved answer into numbered steps in plain words, each with a key on
// the map and a hint saying where that key sits. The hints matter more than the
// key names: people find "bottom row, just right of the space bar" faster than "AltGr".
import { buildKeyboard, type BoardConfig, type DiagramKey } from './geometry';
import type { KeyStroke, Resolution } from './types';

export interface Step {
  code: string;
  verb: 'Hold' | 'Press' | 'Turn on';
  label: string;
  hint: string;
}

/** The main block only: symbols never need the F-row or the arrows, and a smaller map reads better. */
export function mapKeys(board: Omit<BoardConfig, 'formFactor'>): DiagramKey[] {
  return buildKeyboard({ ...board, formFactor: 'tkl' })
    .filter((k) => k.y >= 1.25 && k.x < 15)
    .map((k) => ({ ...k, y: k.y - 1.25 }));
}

const ROWS = ['Top row', 'Second row', 'Middle row', 'Second row from the bottom', 'Bottom row'];
const ORD = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh'];

export function whereIs(code: string, keys: readonly DiagramKey[]): string {
  if (code === 'Space') return 'The long bar at the bottom';
  const key = keys.find((k) => k.code === code);
  if (!key) return '';
  const row = keys.filter((k) => k.y === key.y).sort((a, b) => a.x - b.x);
  const i = row.indexOf(key);
  const n = row.length;
  const name = ROWS[key.y] ?? '';
  let spot: string;
  const space = row.findIndex((k) => k.code === 'Space');
  if (space >= 0 && i === space + 1) spot = 'just right of the space bar';
  else if (space >= 0 && i === space - 1) spot = 'just left of the space bar';
  else if (i === 0) spot = 'far left';
  else if (i === n - 1) spot = 'far right';
  else if (i < n / 2) spot = `${ORD[i] ?? `${i + 1}th`} from the left`;
  else spot = `${ORD[n - 1 - i] ?? `${n - i}th`} from the right`;
  return `${name}, ${spot}`;
}

/** US keycaps print plain "Alt" on both sides, but only the right one types these. */
export const modName = (code: string, label: string) => (code === 'AltRight' && label === 'Alt' ? 'Right Alt' : label);

function strokeSteps(s: KeyStroke, keys: readonly DiagramKey[]): Step[] {
  const out: Step[] = s.modifiers.map((m) =>
    m.role === 'capsLock'
      ? { code: m.code, verb: 'Turn on', label: 'Caps Lock', hint: whereIs(m.code, keys) }
      : { code: m.code, verb: 'Hold', label: modName(m.code, m.label), hint: whereIs(m.code, keys) },
  );
  const label = s.code === 'Space' ? 'the space bar' : s.keyLabel.length === 1 ? s.keyLabel.toUpperCase() : s.keyLabel;
  out.push({ code: s.code, verb: 'Press', label, hint: whereIs(s.code, keys) });
  return out;
}

/** Null for an answer no key types (the code-entry fallback). */
export function stepsFor(option: Resolution | undefined, keys: readonly DiagramKey[]): Step[] | null {
  if (!option || option.kind === 'unicode') return null;
  if (option.kind === 'direct') return strokeSteps(option.stroke, keys);
  const [first = [], second = []] = option.steps.map((s) => strokeSteps(s, keys));
  const last = first[first.length - 1];
  if (last) last.hint = `${last.hint}. Nothing appears yet, that is normal`;
  return [...first, ...second];
}
