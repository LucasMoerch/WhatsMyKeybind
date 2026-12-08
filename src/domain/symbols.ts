// Symbol search over symbols-index.json. See SPEC.md 3.4.
import { hexCodepoint } from './fallback';
import type { SymbolEntry, SymbolsIndex } from './types';

export function adHocSymbol(text: string): SymbolEntry | null {
  const cps = Array.from(text);
  if (cps.length !== 1 || !cps[0]) return null;
  return { c: cps[0], n: `U+${hexCodepoint(cps[0])}`, a: [], g: [] };
}

function score(e: SymbolEntry, q: string, lower: string, hex: string | null): number {
  if (e.c === q) return 1000;
  // The code point is worked out from the glyph, the index doesn't store it.
  if (hex && hexCodepoint(e.c) === hex) return 900;
  const name = e.n.toLowerCase();
  let best = 0;
  if (e.a.includes(lower)) best = Math.max(best, 850);
  if (name === lower) best = Math.max(best, 800);
  if (e.a.some((a) => a.startsWith(lower))) best = Math.max(best, 550);
  // A whole word of the name ("pi" in GREEK SMALL LETTER PI) beats an alias that only starts with it ("pipe").
  if (name.split(/[\s-]+/).includes(lower)) best = Math.max(best, 600);
  if (name.startsWith(lower)) best = Math.max(best, 500);
  if (e.a.some((a) => a.includes(lower))) best = Math.max(best, 350);
  if (name.split(/\s+/).some((w) => w.startsWith(lower)) || name.includes(` ${lower}`)) best = Math.max(best, 300);
  if (e.g.some((g) => g === lower)) best = Math.max(best, 200);
  return best;
}

// Letters people spell out because they can't type them, missing from the index's names.
const SPELLED: Record<string, string> = { ss: 'ß', sz: 'ß', eszett: 'ß', 'sharp s': 'ß', oe: 'œ' };

export function searchSymbols(index: SymbolsIndex, query: string, limit = 60): SymbolEntry[] {
  // NFC, so a pasted é made of e and a combining accent is the one character we index.
  const q = query.trim().normalize('NFC');
  if (!q) return [];
  const lower = q.toLowerCase();
  // Bare hex needs four digits or more: "ae", "be" and "ab" are words people search for,
  // not code points. With U+, 0x or \u in front, two digits are clearly a code.
  const hexMatch = /^(?:(?:u\+|0x|\\u)([0-9a-f]{2,6})|([0-9a-f]{4,6}))$/i.exec(q);
  const hexDigits = hexMatch?.[1] ?? hexMatch?.[2];
  const hex = hexDigits ? hexDigits.toUpperCase().replace(/^0+(?=[0-9A-F]{4})/, '').padStart(4, '0') : null;

  const scored: { e: SymbolEntry; s: number }[] = [];
  for (const e of index) {
    const s = score(e, q, lower, hex);
    if (s > 0) scored.push({ e, s });
  }
  const spelled = SPELLED[lower];
  if (spelled) {
    const hit = scored.find((x) => x.e.c === spelled);
    if (hit) hit.s = Math.max(hit.s, 700);
    else {
      const e = index.find((x) => x.c === spelled) ?? adHocSymbol(spelled);
      if (e) scored.push({ e, s: 700 });
    }
  }
  scored.sort((a, b) => b.s - a.s || (a.e.c.codePointAt(0) ?? 0) - (b.e.c.codePointAt(0) ?? 0));
  const results = scored.slice(0, limit).map((x) => x.e);

  // A single typed glyph always resolves, indexed or not.
  if (Array.from(q).length === 1 && !results.some((r) => r.c === q)) {
    const adHoc = adHocSymbol(q);
    if (adHoc) results.unshift(adHoc);
  }
  return results;
}
