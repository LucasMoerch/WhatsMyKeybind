// Builds symbols-index.json from UnicodeData.txt and CLDR annotations.
import type { Category, SymbolEntry } from '../../src/domain/types';
import { decodeXml } from './text';

export type UnicodeNames = Map<number, { name: string; gc: string }>;

export function parseUnicodeData(text: string): UnicodeNames {
  const out: UnicodeNames = new Map();
  for (const line of text.split('\n')) {
    const [hex, name, gc] = line.split(';');
    if (!hex || !name || !gc || name.startsWith('<')) continue;
    out.set(parseInt(hex, 16), { name, gc });
  }
  return out;
}

/** cp -> keywords (and the tts name) from one CLDR annotations file. */
export function parseAnnotations(xml: string): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const m of xml.matchAll(/<annotation cp="([^"]+)"( type="tts")?>([^<]*)<\/annotation>/g)) {
    const cp = decodeXml(m[1] ?? '');
    const words = decodeXml(m[3] ?? '')
      .split('|')
      .map((w) => w.trim().toLowerCase())
      .filter(Boolean);
    const list = out.get(cp) ?? [];
    for (const w of words) if (!list.includes(w)) list.push(w);
    out.set(cp, list);
  }
  return out;
}

// Ranges worth searching for. Anything else can still be typed in as a glyph.
const RANGES: [number, number][] = [
  [0x21, 0x2f],
  [0x3a, 0x40],
  [0x5b, 0x60],
  [0x7b, 0x7e],
  [0xa1, 0xff],
  [0x100, 0x17f],
  [0x2c6, 0x2dd],
  [0x391, 0x3a9],
  [0x3b1, 0x3c9],
  [0x2010, 0x2027],
  [0x2030, 0x205e],
  [0x2070, 0x209c],
  [0x20a0, 0x20c0],
  [0x2100, 0x214f],
  [0x2150, 0x215f],
  [0x2190, 0x21ff],
];

// Big blocks where most characters are obscure: only keep what CLDR gives an English
// annotation for (a decent proxy for "people actually look for this").
const ANNOTATED_ONLY: [number, number][] = [
  [0x2200, 0x22ff],
  [0x2300, 0x23ff],
];

// Mac modifier glyphs and friends, always included.
const TECHNICAL = '⌘⌥⇧⌃⌫⌦⏎⎋⇥⇤⌅⌤⏏⌈⌉⌊⌋⌀⌂⏻⇪';

const NORDIC = new Set('æÆøØåÅäÄöÖþÞðÐ');
const QUOTES = new Set('"\'«»‚„‘’“”‹›`');
const TYPOGRAPHY = new Set('§¶†‡©®™°…•·‰′″¦¡¿–—‐‑‒―⁄');

const CURATED: Record<string, string[]> = {
  '@': ['at', 'at sign', 'snabel-a'],
  '{': ['curly brace', 'brace'],
  '}': ['curly brace', 'brace'],
  '[': ['square bracket'],
  ']': ['square bracket'],
  '|': ['pipe', 'vertical bar'],
  '\\': ['backslash'],
  '/': ['slash', 'forward slash'],
  '~': ['tilde'],
  '`': ['backtick', 'grave'],
  '^': ['caret', 'circumflex'],
  '#': ['hash', 'number sign', 'octothorpe'],
  '&': ['ampersand', 'and'],
  '€': ['euro'],
  '$': ['dollar'],
  '£': ['pound', 'sterling'],
  '§': ['section'],
  '–': ['en dash'],
  '—': ['em dash'],
  '…': ['ellipsis'],
  '⌘': ['command', 'cmd'],
  '⌥': ['option', 'alt'],
  '⇧': ['shift'],
  '⌃': ['control', 'ctrl'],
};

function categories(ch: string, name: string, gc: string, cp: number): Category[] {
  const g = new Set<Category>();
  if (QUOTES.has(ch) || gc === 'Pi' || gc === 'Pf') g.add('quotes');
  else if (gc === 'Ps' || gc === 'Pe') g.add('brackets');
  else if (gc.startsWith('P')) g.add('punctuation');
  if (gc === 'Sc') g.add('currency');
  if (gc === 'Sm' && !name.includes('ARROW')) g.add('math');
  if (name.includes('ARROW')) g.add('arrows');
  if (NORDIC.has(ch)) g.add('nordic');
  if (/^LATIN (SMALL|CAPITAL) LETTER .+ WITH /.test(name)) g.add('accented');
  if (TYPOGRAPHY.has(ch)) g.add('typography');
  if (cp >= 0x391 && cp <= 0x3c9) g.add('greek');
  // The micro sign is a letter to Unicode, but it is on many keyboards (AltGr + M) and people look for it as a unit.
  if (cp === 0xb5) g.add('math');
  if (cp >= 0x2300 && cp <= 0x23ff) g.add('technical');
  if (/SUPERSCRIPT|SUBSCRIPT|VULGAR FRACTION/.test(name)) g.add('superscript');
  if (gc === 'Sm' && name.includes('ARROW')) g.add('math');
  return [...g];
}

export interface BuildSymbolsInput {
  unicodeData: UnicodeNames;
  /** One map per language, in priority order. */
  annotations: Map<string, string[]>[];
  /** Extra characters to include, e.g. everything the generated layouts can type. */
  extra?: Iterable<string>;
  /** Max aliases kept per symbol, to stay inside the load budget. */
  maxAliases?: number;
}

export function buildSymbolsIndex(input: BuildSymbolsInput): SymbolEntry[] {
  const maxAliases = input.maxAliases ?? 8;
  const cps = new Set<number>();
  for (const [lo, hi] of RANGES) for (let cp = lo; cp <= hi; cp++) cps.add(cp);
  const english = input.annotations[0];
  for (const [lo, hi] of ANNOTATED_ONLY) {
    for (let cp = lo; cp <= hi; cp++) if (english?.has(String.fromCodePoint(cp))) cps.add(cp);
  }
  for (const ch of TECHNICAL) cps.add(ch.codePointAt(0) ?? 0);
  for (const ch of input.extra ?? []) {
    const cp = ch.codePointAt(0);
    if (cp !== undefined && Array.from(ch).length === 1) cps.add(cp);
  }
  const out: SymbolEntry[] = [];
  for (const cp of [...cps].sort((a, b) => a - b)) {
    const info = input.unicodeData.get(cp);
    if (!info) continue;
    const { name, gc } = info;
    // controls, spaces, combining marks and private use are not useful search results
    if (/^(C|Z|M)/.test(gc)) continue;
    const ch = String.fromCodePoint(cp);
    const g = categories(ch, name, gc, cp);
    // plain letters and digits only make it in when a category claims them
    if (/^[LN]/.test(gc) && g.length === 0) continue;
    const aliases: string[] = [];
    const add = (w: string) => {
      if (aliases.length < maxAliases && !aliases.includes(w) && w !== name.toLowerCase()) aliases.push(w);
    };
    (CURATED[ch] ?? []).forEach(add);
    for (const lang of input.annotations) (lang.get(ch) ?? []).forEach(add);
    out.push({ c: ch, cp: cp.toString(16).toUpperCase().padStart(4, '0'), n: name, a: aliases, g });
  }
  return out;
}
