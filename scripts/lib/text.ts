// Small text helpers shared by the CLDR and XKB parsers.

const NAMED: Record<string, string> = { lt: '<', gt: '>', amp: '&', apos: "'", quot: '"' };

export function decodeXml(s: string): string {
  return s.replace(/&(#x[0-9a-fA-F]+|#\d+|\w+);/g, (m, ent: string) => {
    if (ent.startsWith('#x')) return String.fromCodePoint(parseInt(ent.slice(2), 16));
    if (ent.startsWith('#')) return String.fromCodePoint(parseInt(ent.slice(1), 10));
    return NAMED[ent] ?? m;
  });
}

/** CLDR keyboard files escape some characters as \u{22}. */
export function decodeCldrEscapes(s: string): string {
  return s.replace(/\\u\{([0-9a-fA-F]+)\}/g, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)));
}

export function parseAttrs(s: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of s.matchAll(/([\w:-]+)\s*=\s*"([^"]*)"/g)) {
    if (m[1] !== undefined && m[2] !== undefined) out[m[1]] = decodeXml(m[2]);
  }
  return out;
}

export function codePoints(s: string): string[] {
  return Array.from(s);
}

/** True for strings we never want to show as key output (control characters, empty). */
export function isUnprintable(s: string): boolean {
  // eslint-disable-next-line no-control-regex
  return s.length === 0 || /[\u0000-\u001f\u007f-\u009f]/.test(s);
}

export function slug(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
