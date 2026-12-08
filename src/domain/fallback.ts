// Codes for characters no key types: the Windows Alt code and the Unicode hex. The
// advice built from them lives in otherWays.ts.

// Windows-1252 bytes 0x80..0x9F. Everything else in 0x20..0xFF maps to itself.
const CP1252_HIGH: Record<string, number> = {
  '€': 0x80, '‚': 0x82, 'ƒ': 0x83, '„': 0x84, '…': 0x85, '†': 0x86, '‡': 0x87, 'ˆ': 0x88, '‰': 0x89,
  'Š': 0x8a, '‹': 0x8b, 'Œ': 0x8c, 'Ž': 0x8e, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95,
  '–': 0x96, '—': 0x97, '˜': 0x98, '™': 0x99, 'š': 0x9a, '›': 0x9b, 'œ': 0x9c, 'ž': 0x9e, 'Ÿ': 0x9f,
};

export function cp1252Code(char: string): number | null {
  if (char in CP1252_HIGH) return CP1252_HIGH[char] ?? null;
  const cp = char.codePointAt(0);
  if (cp === undefined || Array.from(char).length !== 1) return null;
  if ((cp >= 0x20 && cp <= 0x7e) || (cp >= 0xa0 && cp <= 0xff)) return cp;
  return null;
}

export function hexCodepoint(char: string): string {
  return (char.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, '0');
}
