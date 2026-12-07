// What a keyboard can type, for browsing instead of typing. People who come here
// often can't type the symbol they're after, so they need to point at it instead.
import type { Layout, SymbolEntry } from './types';

/** The symbols people ask about most, in the order they ask. */
export const POPULAR = ['@', '€', '$', '£', '¥', '½', '{', '}', '[', ']', '\\', '|', '~', '<', '>', '#', '&', '^', '`', '?'];

/** The maths signs people look up, most of which no keyboard prints. Picking one shows its keys, or the other ways to get it. */
export const MATH = ['≠', '≤', '≥', '≈', '±', '×', '÷', '√', '∞', 'π', '∑', 'µ', '°', '‰', '²', '³', '½', '¼', '¾'];

const VISIBLE = /^[^\p{C}\p{Z}]$/u;

/** Every single character this layout produces, straight from a key or through an accent key. */
export function typeable(layout: Layout): string[] {
  const out = new Set<string>();
  const add = (s: string) => {
    if (VISIBLE.test(s)) out.add(s);
  };
  for (const entry of Object.values(layout.keys)) for (const v of Object.values(entry)) if (typeof v === 'string') add(v);
  for (const table of Object.values(layout.deadKeys)) for (const v of Object.values(table)) add(v);
  return [...out];
}

/**
 * The letters printed on this keyboard that a US one lacks: æ ø å on a Danish
 * one, ä ö ü ß on a German one. These are what people from that country look up.
 */
export function ownLetters(layout: Layout): string[] {
  const out: string[] = [];
  for (const entry of Object.values(layout.keys)) {
    const v = entry.normal;
    if (typeof v === 'string' && /^\p{L}$/u.test(v) && !/^[a-z]$/.test(v) && !out.includes(v)) out.push(v);
  }
  // In the order of that language's alphabet, the order its speakers expect.
  return out.sort(new Intl.Collator(layout.locale).compare);
}

export const GROUPS = ['Letters with marks', 'Money', 'Brackets', 'Punctuation', 'Quotes', 'Math', 'Arrows and shapes', 'Other'] as const;
export type Group = (typeof GROUPS)[number];

function groupOf(c: string, entry: SymbolEntry | undefined): Group | null {
  const g = entry?.g[0];
  if (g === 'accented' || g === 'nordic' || g === 'greek') return 'Letters with marks';
  if (g === 'currency' || /\p{Sc}/u.test(c)) return 'Money';
  // Low quotes like „ count as opening brackets to Unicode, but nobody looks for them there.
  if (g === 'quotes' || /[\p{Pi}\p{Pf}"'‚„]/u.test(c)) return 'Quotes';
  if (g === 'brackets' || /[\p{Ps}\p{Pe}]/u.test(c)) return 'Brackets';
  if (g === 'math' || g === 'superscript' || /\p{Sm}/u.test(c)) return 'Math';
  if (g === 'arrows') return 'Arrows and shapes';
  if (g === 'punctuation' || g === 'typography' || /\p{P}/u.test(c)) return 'Punctuation';
  // Plain letters and digits are on every key already; nobody needs to look them up.
  if (/^[a-zA-Z0-9]$/.test(c)) return null;
  if (/\p{L}/u.test(c)) return 'Letters with marks';
  return 'Other';
}

/** Everything this keyboard types, sorted into groups a person would look in. */
export function grouped(chars: readonly string[], index: readonly SymbolEntry[]): { group: Group; chars: string[] }[] {
  const byChar = new Map(index.map((e) => [e.c, e]));
  const buckets = new Map<Group, string[]>();
  const have = new Set(chars);
  for (const c of chars) {
    // Capitals are the small letter with Shift, which the answer for the small one says.
    if (c !== c.toLowerCase() && have.has(c.toLowerCase())) continue;
    const g = groupOf(c, byChar.get(c));
    if (g) buckets.set(g, [...(buckets.get(g) ?? []), c]);
  }
  return GROUPS.filter((g) => buckets.has(g)).map((group) => ({ group, chars: (buckets.get(group) ?? []).sort((a, b) => a.localeCompare(b)) }));
}
