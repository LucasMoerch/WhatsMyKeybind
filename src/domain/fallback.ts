// What to do when the layout simply cannot type a character. See SPEC.md 4.1 step 6.
import type { FormFactor, OS } from './types';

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

function utf16Units(char: string): string[] {
  const units: string[] = [];
  for (let i = 0; i < char.length; i++) units.push(char.charCodeAt(i).toString(16).toUpperCase().padStart(4, '0'));
  return units;
}

export function unicodeFallback(char: string, os: OS, formFactor: FormFactor, name?: string) {
  const codepoint = hexCodepoint(char);
  const what = name ? `"${name.toLowerCase()}"` : `U+${codepoint}`;
  const steps: string[] = [];
  const notes: string[] = [];
  if (os === 'macos') {
    const units = utf16Units(char);
    steps.push('Add "Unicode Hex Input" under System Settings > Keyboard > Input Sources, then switch to it.');
    steps.push(units.length > 1 ? `Hold Option and type ${units[0]}, then ${units[1]} (UTF-16 pair).` : `Hold Option and type ${codepoint}.`);
    steps.push(`Or press Ctrl + Cmd + Space to open the Character Viewer and search for ${what}.`);
  } else if (os === 'windows') {
    steps.push(`Press Win + . to open the emoji and symbol panel, then look under Symbols for ${what}.`);
    const alt = cp1252Code(char);
    if (alt !== null) {
      const digits = String(alt).padStart(4, '0');
      steps.push(`Or use Alt + ${digits}: hold Alt, type ${digits} on the numpad, then release Alt (Western code page 1252).`);
      // Every form factor we model (60%, TKL) lacks a numpad.
      if (formFactor === '60' || formFactor === 'tkl') notes.push('Alt codes need a numpad. TKL and 60% boards have none, unless their Fn layer provides one.');
    }
  } else {
    steps.push(`Press Ctrl + Shift + U, type ${codepoint.toLowerCase()}, then press Enter or Space.`);
    notes.push('This works in GTK and IBus apps. Some Qt apps and terminals need a different input method.');
  }
  return { codepoint, steps, notes };
}
