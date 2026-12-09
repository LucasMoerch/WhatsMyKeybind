// Runs the app's own resolver at build time, so the static pages say exactly what
// the interactive map would say for the same keyboard.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { resolve } from '../../src/domain/resolver';
import { LayoutSchema, LayoutsIndexSchema } from '../../src/domain/schemas';
import { codeAt } from '../../src/domain/geometry';
import { mapKeys, modName, stepsFor, type Step } from '../../src/domain/steps';
import type { KeyStroke, KeyboardProfile, Layout, LayoutsIndex, OS, PhysicalShape } from '../../src/domain/types';

export interface Answer {
  os: OS;
  char: string;
  /** key: a key or key combination types it. code: only a Unicode code or symbol panel does. */
  kind: 'key' | 'code';
  /** One line, like "AltGr + Q" or "´, then Space". */
  combo: string;
  steps: Step[];
  /** For kind "code": the fallback instructions. */
  deadKey: boolean;
  /** ANSI board: there is no key left of Z. */
  ansi: boolean;
  /** When the answer needs the key left of Z: what to do on a board without it. */
  noIsoKey?: Answer;
}

export class Data {
  readonly index: LayoutsIndex;
  private layouts = new Map<string, Layout>();

  constructor(private dataDir: string) {
    this.index = LayoutsIndexSchema.parse(JSON.parse(readFileSync(join(dataDir, 'layouts-index.json'), 'utf8')));
  }

  layout(id: string): Layout {
    let l = this.layouts.get(id);
    if (!l) {
      const entry = this.index.find((e) => e.id === id);
      if (!entry) throw new Error(`Unknown layout ${id}. Check scripts/seo/catalog.ts against layouts-index.json.`);
      l = LayoutSchema.parse(JSON.parse(readFileSync(join(this.dataDir, 'layouts', `${entry.id}.json`), 'utf8')));
      this.layouts.set(id, l);
    }
    return l;
  }

  shape(id: string): PhysicalShape {
    return this.index.find((e) => e.id === id)?.defaultShape ?? 'iso';
  }
}


function comboOf(s: KeyStroke): string {
  const key = s.code === 'Space' ? 'Space' : s.keyLabel.length === 1 ? s.keyLabel.toUpperCase() : s.keyLabel;
  return [...s.modifiers.map((m) => (m.role === 'capsLock' ? 'Caps Lock on' : modName(m.code, m.label))), key].join(' + ');
}

export function answer(data: Data, layoutId: string, os: OS, char: string, name?: string, board?: PhysicalShape): Answer {
  const shape = board ?? data.shape(layoutId);
  const layout = data.layout(layoutId);
  const profile: KeyboardProfile = {
    id: 'page',
    name: 'page',
    os,
    physicalShape: shape,
    formFactor: 'tkl',
    keycapLayoutId: layoutId,
    osLayoutId: layoutId,
    modifierSwaps: {},
  };
  const best = resolve(char, { profile, osLayout: layout, keycapLayout: layout, name }).options[0];
  const keys = mapKeys({ os, shape });
  // Same caveat the app gives: on ISO boards this key has two common homes.
  const steps = (stepsFor(best, keys) ?? []).map((s) => ({
    ...s,
    hint: shape === 'iso' && s.code === 'Backslash' ? `${s.hint}. On some keyboards it sits between Backspace and Enter instead` : s.hint,
  }));
  const ansi = shape === 'ansi';
  // Plenty of people in Denmark or Germany type on a US-style board at work, with a
  // long left Shift and no key before Z. The page should not stop at "press the key
  // left of Z" for them, so it also says what works without that key.
  const leftOfZ = codeAt('B00', os, shape);
  const noIsoKey = shape === 'iso' && steps.some((s) => s.code === leftOfZ) ? answer(data, layoutId, os, char, name, 'ansi') : undefined;
  if (!best || best.kind === 'unicode') {
    return { os, char, kind: 'code', combo: '', steps: [], deadKey: false, ansi, noIsoKey };
  }
  if (best.kind === 'direct') {
    return { os, char, kind: 'key', combo: comboOf(best.stroke), steps, deadKey: false, ansi, noIsoKey };
  }
  return { os, char, kind: 'key', combo: `${comboOf(best.steps[0])}, then ${comboOf(best.steps[1])}`, steps, deadKey: true, ansi, noIsoKey };
}
