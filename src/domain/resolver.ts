// Turns "I want to type X" into ranked physical key presses for one profile.
// Pure and synchronous: callers load the layouts first. See SPEC.md 4.1.
import { hexCodepoint } from './fallback';
import { fnHintFor, physicalCodes, type BoardConfig } from './geometry';
import { physicalModifiers } from './modifiers';
import type { KeyCode, KeyOutput, KeyStroke, KeyboardProfile, Layer, Layout, OsModifierRole, Resolution, ResolveResult } from './types';

export interface ResolveContext {
  profile: KeyboardProfile;
  osLayout: Layout;
  /** Layout that matches the printed legends. Falls back to the OS layout. */
  keycapLayout?: Layout | null;
  /** Optional Unicode name, used in fallback text. */
  name?: string;
}

const LAYER_COST: Record<Layer, number> = { normal: 0, shift: 1, alt: 2, shiftAlt: 3, caps: 4 };
const FN_COST = 2;
const DEAD_BASE_COST = 10;
const FALLBACK_COST = 100;
const LAYER_ORDER: Layer[] = ['normal', 'shift', 'alt', 'shiftAlt', 'caps'];

const CODE_LABELS: Record<string, string> = { Space: 'Space', IntlBackslash: 'ISO key', IntlRo: 'Ro', IntlYen: 'Yen' };

export function keyLabelFor(code: KeyCode, keycapLayout: Layout | null | undefined): string {
  const out = keycapLayout?.keys[code]?.normal;
  if (code === 'Space') return 'Space';
  if (typeof out === 'string') return /^\p{Ll}$/u.test(out) ? out.toUpperCase() : out;
  if (out) return out.dead;
  return CODE_LABELS[code] ?? code.replace(/^(Key|Digit)/, '');
}

function rolesForLayer(layer: Layer, profile: KeyboardProfile): OsModifierRole[] {
  const alt: OsModifierRole = profile.os === 'macos' ? 'option' : 'altGr';
  switch (layer) {
    case 'normal':
    case 'caps':
      return [];
    case 'shift':
      return ['shift'];
    case 'alt':
      return [alt];
    case 'shiftAlt':
      return ['shift', alt];
  }
}

function sameOutput(out: KeyOutput | undefined, target: KeyOutput): boolean {
  if (out === undefined) return false;
  if (typeof target === 'string') return out === target;
  return typeof out !== 'string' && out.dead === target.dead;
}

interface Found {
  code: KeyCode;
  layer: Layer;
}

function findAll(layout: Layout, target: KeyOutput): Found[] {
  const found: Found[] = [];
  for (const [code, entry] of Object.entries(layout.keys)) {
    for (const layer of LAYER_ORDER) if (sameOutput(entry[layer], target)) found.push({ code, layer });
  }
  return found;
}

export function resolve(char: string, ctx: ResolveContext): ResolveResult {
  const { profile, osLayout } = ctx;
  const keycapLayout = ctx.keycapLayout ?? osLayout;
  const board: BoardConfig = { os: profile.os, shape: profile.physicalShape, formFactor: profile.formFactor };
  const present = physicalCodes(board);
  const unreachable: ResolveResult['unreachable'] = [];

  const stroke = (f: Found): { stroke: KeyStroke; cost: number } | null => {
    const fnHint = fnHintFor(f.code, board);
    if (!present.has(f.code) && !fnHint) return null;
    const modifiers = physicalModifiers(profile, rolesForLayer(f.layer, profile), keycapLayout.os);
    if (f.layer === 'caps') modifiers.unshift({ code: 'CapsLock', role: 'capsLock', label: 'Caps Lock (toggle on first)' });
    return {
      stroke: { code: f.code, layer: f.layer, modifiers, keyLabel: keyLabelFor(f.code, keycapLayout), fnHint },
      cost: LAYER_COST[f.layer] + (fnHint ? FN_COST : 0),
    };
  };

  const cheapest = (target: KeyOutput) => {
    let best: { stroke: KeyStroke; cost: number } | null = null;
    for (const f of findAll(osLayout, target)) {
      const s = stroke(f);
      if (s && (!best || s.cost < best.cost)) best = s;
    }
    return best;
  };

  const options: Resolution[] = [];
  for (const f of findAll(osLayout, char)) {
    const s = stroke(f);
    if (!s) unreachable.push({ code: f.code, layer: f.layer });
    else options.push({ kind: 'direct', cost: s.cost, stroke: s.stroke });
  }

  for (const [dead, table] of Object.entries(osLayout.deadKeys)) {
    for (const [base, result] of Object.entries(table)) {
      if (result !== char) continue;
      const first = cheapest({ dead });
      // XKB layouts leave the space bar out, but it types a space on every keyboard. Accent
      // key then space is how you get a plain ~ ^ ` ´ ¨ on most European layouts.
      const second = base === ' ' ? (cheapest(' ') ?? stroke({ code: 'Space', layer: 'normal' })) : cheapest(base);
      if (!first || !second) continue;
      options.push({ kind: 'deadKey', cost: DEAD_BASE_COST + first.cost + second.cost, dead, steps: [first.stroke, second.stroke] });
    }
  }

  if (!options.length) {
    // No key types it. What to do instead (symbol panel, Compose, codes) is otherWays.ts.
    options.push({ kind: 'unicode', cost: FALLBACK_COST, os: profile.os, codepoint: hexCodepoint(char) });
  }

  const firstCode = (r: Resolution) => (r.kind === 'direct' ? r.stroke.code : r.kind === 'deadKey' ? r.steps[0].code : '');
  options.sort((a, b) => a.cost - b.cost || firstCode(a).localeCompare(firstCode(b)));
  return { char, options, unreachable };
}
