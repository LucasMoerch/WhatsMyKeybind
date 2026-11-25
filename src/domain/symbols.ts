// Symbol search over symbols-index.json. See SPEC.md 3.4.
import { hexCodepoint } from './fallback';
import type { SymbolEntry, SymbolsIndex } from './types';

export function adHocSymbol(text: string): SymbolEntry | null {
  const cps = Array.from(text);
  if (cps.length !== 1 || !cps[0]) return null;
  const cp = hexCodepoint(cps[0]);
  return { c: cps[0], cp, n: `U+${cp}`, a: [], g: [] };
}

function score(e: SymbolEntry, q: string, lower: string, hex: string | null): number {
  if (e.c === q) return 1000;
  if (hex && e.cp === hex) return 900;
  const name = e.n.toLowerCase();
  let best = 0;
  if (e.a.includes(lower)) best = Math.max(best, 850);
  if (name === lower) best = Math.max(best, 800);
  if (e.a.some((a) => a.startsWith(lower))) best = Math.max(best, 550);
  if (name.startsWith(lower)) best = Math.max(best, 500);
  if (e.a.some((a) => a.includes(lower))) best = Math.max(best, 350);
  if (name.split(/\s+/).some((w) => w.startsWith(lower)) || name.includes(` ${lower}`)) best = Math.max(best, 300);
  if (e.g.some((g) => g === lower)) best = Math.max(best, 200);
  return best;
}

export function searchSymbols(index: SymbolsIndex, query: string, limit = 60): SymbolEntry[] {
  const q = query.trim();
  if (!q) return [];
  const lower = q.toLowerCase();
  const hexMatch = /^(?:u\+|0x|\\u)?([0-9a-f]{2,6})$/i.exec(q);
  const hex = hexMatch?.[1] ? hexMatch[1].toUpperCase().replace(/^0+(?=[0-9A-F]{4})/, '').padStart(4, '0') : null;

  const scored: { e: SymbolEntry; s: number }[] = [];
  for (const e of index) {
    const s = score(e, q, lower, hex);
    if (s > 0) scored.push({ e, s });
  }
  scored.sort((a, b) => b.s - a.s || a.e.cp.localeCompare(b.e.cp));
  const results = scored.slice(0, limit).map((x) => x.e);

  // A single typed glyph always resolves, indexed or not.
  if (Array.from(q).length === 1 && !results.some((r) => r.c === q)) {
    const adHoc = adHocSymbol(q);
    if (adHoc) results.unshift(adHoc);
  }
  return results;
}
