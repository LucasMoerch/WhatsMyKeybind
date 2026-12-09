// Ways to type a character that has no key on the keyboard: the tools each computer
// ships with, written for people who have never heard of a code point. The app and
// the static pages both render this, so the advice is the same everywhere.
import { cp1252Code, hexCodepoint } from './fallback';
import type { OS } from './types';

/** keys: held together ("Ctrl + Shift + U"). typed: pressed one after another. */
export type Part = { keys: string[] } | { typed: string[] } | { text: string };

export interface Way {
  id: 'panel' | 'altcode' | 'altx' | 'remap' | 'viewer' | 'compose' | 'code';
  title: string;
  how: Part[];
  /** When it does not work, so nobody blames themselves. */
  note?: string;
}

// The shortest Compose sequence for each character in the X11 en_US.UTF-8 table,
// which is what GTK, Qt and most Linux desktops follow. Read off the file once
// rather than shipped whole: it has thousands of entries nobody looks up.
// Capitals mean the capital letter, so Shift is part of typing it.
const COMPOSE: Record<string, string> = {
  '—': '- - -', '–': '- - .', '…': '. .', '•': '. =', '«': '< <', '»': '> >', '©': 'o c', '®': 'o r', '™': 'T M',
  '°': 'o o', '±': '+ -', '×': 'x x', '÷': ': -', '½': '1 2', '¼': '1 4', '¾': '3 4', '€': '= e', '£': 'L -',
  '¥': 'Y =', '¢': 'c |', '§': 's o', '¶': 'p !', '¿': '? ?', '¡': '! !', '²': '^ 2', '³': '^ 3', '¹': '^ 1',
  '“': '< "', '”': '> "', '‘': "< '", '’': "> '", '„': ', "', '≠': '/ =', '→': '- >', '←': '< -', '↑': '| ^',
  '↓': '| v', '≤': '< =', '≥': '> =', '∞': '8 8', 'µ': 'm u', '·': '. -', '¬': ', -', '≈': '~ ~', '√': 'v /', '‰': '% o',
  'é': "' e", 'è': '` e', 'ê': '^ e', 'ë': '" e', 'á': "' a", 'à': '` a', 'â': '^ a', 'ä': '" a', 'ã': '~ a',
  'å': 'o a', 'æ': 'a e', 'ç': ', c', 'í': "' i", 'ì': '` i', 'î': '^ i', 'ï': '" i', 'ñ': '~ n', 'ó': "' o",
  'ò': '` o', 'ô': '^ o', 'ö': '" o', 'õ': '~ o', 'ø': '/ o', 'œ': 'o e', 'ú': "' u", 'ù': '` u', 'û': '^ u',
  'ü': '" u', 'ý': "' y", 'ÿ': '" y', 'ß': 's s', 'É': "' E", 'È': '` E', 'À': '` A', 'Ç': ', C', 'Ñ': '~ N',
  'Ö': '" O', 'Ü': '" U', 'Ä': '" A', 'Å': 'o A', 'Æ': 'A E', 'Ø': '/ O',
  '@': 'A T', '#': '+ +', '~': '- Space', '{': '( -', '}': ') -', '[': '( (', ']': ') )', '|': '/ ^', '\\': '/ /',
};

export const composeFor = (char: string): string[] | undefined => COMPOSE[char]?.split(' ');

/** "EM DASH" reads as shouting in a sentence; the panels search fine in lower case. */
const searchName = (char: string, name?: string) => (name && !name.startsWith('U+') ? name.toLowerCase() : char);

export function otherWays(char: string, os: OS, name?: string): Way[] {
  const ways: Way[] = [];
  if (os === 'windows') {
    const alt = cp1252Code(char);
    // Plain ASCII like < or \ only lands here when the keyboard is missing the key it
    // sits on (the one left of Z on ANSI boards). Alt codes below 128 are the same on
    // every Windows language, so the short code is safe. I left the symbol panel out
    // for these because I couldn't confirm it lists them.
    const ascii = alt !== null && alt < 128;
    if (!ascii)
      ways.push({
        id: 'panel',
        title: 'From the symbol panel',
        how: [{ keys: ['Win', '.'] }, { text: ` opens the emoji and symbol panel. Pick the Ω tab and look for ${char}.` }],
      });
    if (alt !== null) {
      const digits = ascii ? String(alt) : String(alt).padStart(4, '0');
      ways.push({
        id: 'altcode',
        title: 'With the number pad',
        how: [{ text: 'Hold ' }, { keys: ['Alt'] }, { text: ', type ' }, { typed: [...digits] }, { text: ' on the number pad, then let go of Alt.' }],
        note: 'The number keys above the letters do not work for this, so it needs a keyboard with a number pad and Num Lock on.',
      });
    } else {
      // No Alt code that types the same thing on every Windows language, but Word has its own.
      ways.push({
        id: 'altx',
        title: 'In Word',
        how: [{ text: 'Type ' }, { typed: [...hexCodepoint(char)] }, { text: ', then press ' }, { keys: ['Alt', 'X'] }, { text: '. Word turns the code into the symbol.' }],
      });
    }
    if (ascii)
      // Someone who needs < every day wants a key, not a code. PowerToys is Microsoft's
      // own and its Keyboard Manager can send text from a key (learn.microsoft.com).
      ways.push({
        id: 'remap',
        title: 'Give it a key of its own',
        how: [{ text: 'Install Microsoft PowerToys, open Keyboard Manager and remap a key you never use to send the text ' }, { typed: [char] }, { text: '.' }],
        note: 'It only works while PowerToys is running, and not on the sign-in screen.',
      });
  } else if (os === 'macos') {
    ways.push({
      id: 'viewer',
      title: 'From the Character Viewer',
      how: [{ keys: ['Control', 'Command', 'Space'] }, { text: ` opens it. Search for "${searchName(char, name)}" and double-click it.` }],
    });
  } else {
    const seq = composeFor(char);
    if (seq)
      ways.push({
        id: 'compose',
        title: 'With a Compose key',
        how: [{ text: 'Press ' }, { keys: ['Compose'] }, { text: ', then type ' }, { typed: seq }],
        note: 'Most Linux setups have no Compose key until you pick one in your keyboard settings, for example Right Alt or Caps Lock.',
      });
    ways.push({
      id: 'code',
      title: 'With its code',
      how: [{ keys: ['Ctrl', 'Shift', 'U'] }, { text: ', type ' }, { typed: [...hexCodepoint(char).toLowerCase()] }, { text: ', then press ' }, { keys: ['Space'] }],
      note: 'Works in most apps, but not all of them.',
    });
  }
  return ways;
}

/** The same thing as one line of text, for places that cannot draw keys. */
export function wayText(w: Way): string {
  return w.how
    .map((p) => ('keys' in p ? p.keys.join(' + ') : 'typed' in p ? p.typed.join(' ') : p.text))
    .join('')
    .trim();
}

/**
 * The line above the list. When the symbol does have a key, just one this board
 * lacks, saying so stops people hunting for a key that isn't there.
 */
export function noKeyLine(char: string, missingIsoKey = false, board = 'your keyboard'): string {
  const Board = board.charAt(0).toUpperCase() + board.slice(1);
  return missingIsoKey
    ? `${char} is on the key between left Shift and Z, and ${board} has no key there. Other ways to get it:`
    : `${Board} has no key for ${char}. Other ways to get it:`;
}
