// Runs the app's own resolver at build time, so the static pages say exactly what
// the interactive map would say for the same keyboard.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { resolve } from '../../src/domain/resolver';
import { LayoutSchema, LayoutsIndexSchema } from '../../src/domain/schemas';
import { mapKeys, stepsFor, type Step } from '../../src/domain/steps';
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
  fallback: string[];
  deadKey: boolean;
  /** No modifier, a single press: the key has the symbol printed on it. */
  trivial: boolean;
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

// US keycaps print plain "Alt" on both sides, but only the right one types these.
const modName = (code: string, label: string) => (code === 'AltRight' && label === 'Alt' ? 'Right Alt' : label);

function comboOf(s: KeyStroke): string {
  const key = s.code === 'Space' ? 'Space' : s.keyLabel.length === 1 ? s.keyLabel.toUpperCase() : s.keyLabel;
  return [...s.modifiers.map((m) => (m.role === 'capsLock' ? 'Caps Lock on' : modName(m.code, m.label))), key].join(' + ');
}

export function answer(data: Data, layoutId: string, os: OS, char: string, name?: string): Answer {
  const shape = data.shape(layoutId);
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
    label: modName(s.code, s.label),
    hint: shape === 'iso' && s.code === 'Backslash' ? `${s.hint}. On some keyboards it sits between Backspace and Enter instead` : s.hint,
  }));
  if (!best || best.kind === 'unicode') {
    return { os, char, kind: 'code', combo: '', steps: [], fallback: best?.kind === 'unicode' ? best.steps : [], deadKey: false, trivial: false };
  }
  if (best.kind === 'direct') {
    return { os, char, kind: 'key', combo: comboOf(best.stroke), steps, fallback: [], deadKey: false, trivial: best.stroke.modifiers.length === 0 };
  }
  return { os, char, kind: 'key', combo: `${comboOf(best.steps[0])}, then ${comboOf(best.steps[1])}`, steps, fallback: [], deadKey: true, trivial: false };
}
