// The first-visit questions. The layout question works like a game of twenty
// questions with keys: each press should split the remaining layouts as evenly
// as possible, so most people are done after one or two presses.
import { matches } from './calibration';
import { COMMON, rankLayouts } from './inference';
import type { Landmarks, OS } from './types';

export interface KeyQuestion {
  code: string;
  /** Finishes "Press ..." in the UI. Describes the key by where it sits, never by its label. */
  where: string;
  /** Ask for the Shift layer instead ("hold Shift and press 2"). */
  shift?: boolean;
}

// Keys people can find without knowing their layout. Letters near the edges
// tell QWERTY, QWERTZ and AZERTY apart; the punctuation keys tell languages apart.
export const KEY_QUESTIONS: readonly KeyQuestion[] = [
  { code: 'Semicolon', where: 'the key just right of L' },
  // Shift + 2 alone separates US (@) from UK and most of Europe (").
  { code: 'Digit2', where: 'Shift and 2 together', shift: true },
  { code: 'Digit3', where: 'Shift and 3 together', shift: true },
  { code: 'BracketLeft', where: 'the key just right of P' },
  { code: 'Quote', where: 'the second key right of L' },
  { code: 'Minus', where: 'the key just right of 0 (zero)' },
  { code: 'KeyY', where: 'the key between T and U' },
  { code: 'KeyQ', where: 'the top-left letter key, next to Tab' },
  { code: 'Backquote', where: 'the key left of 1' },
];

const MAX_PRESSES = 4;

// "windows-en-gb" is its own layout, "windows-en-extended" a variant of "windows-en".
// CLDR ids put a two-letter region third; XKB ids put the country second.
const familyOf = (id: string) => {
  const parts = id.split('-');
  return parts.slice(0, parts[2]?.length === 2 ? 3 : 2).join('-');
};
const countryOf = (id: string) => familyOf(id).split('-').at(-1) ?? '';

function output(landmarks: Landmarks, id: string, q: KeyQuestion): string {
  const lm = landmarks.layouts[id];
  const i = landmarks.codes.indexOf(q.code);
  const v = (q.shift ? lm?.s[i] : lm?.n[i]) ?? '';
  // Dead keys all report "Dead" in the browser, so they only tell us it is a dead key.
  return v.startsWith('Dead:') ? 'Dead' : v.toLowerCase();
}

/** Layouts of the OS, narrowed by Chromium's layout map when that helped. */
export function startingCandidates(landmarks: Landmarks, os: OS, prefiltered: readonly string[] = []): string[] {
  const all = Object.keys(landmarks.layouts).filter((id) => id.startsWith(`${os}-`));
  const kept = prefiltered.filter((id) => all.includes(id));
  return kept.length ? kept : all;
}

/**
 * The key whose answer splits the candidates best, or null when asking more
 * would not change the pick (everything left types the same on every key we can ask about).
 */
export function nextKeyQuestion(candidates: readonly string[], landmarks: Landmarks, asked: readonly string[], guess?: string): KeyQuestion | null {
  if (asked.length >= MAX_PRESSES || candidates.length < 2) return null;
  // The browser language alone is a weak hint, but once two presses agree with it, trust
  // it, unless a popular layout that types differently is still in the running (US and
  // UK agree on a lot). Then ask only what tells those two apart.
  if (guess && asked.length >= 2 && candidates.includes(guess)) {
    const open = KEY_QUESTIONS.filter((q) => !asked.includes(q.code));
    const rivals = candidates.filter((id) => familyOf(id) !== familyOf(guess) && COMMON.slice(0, 12).includes(countryOf(id)));
    let pick: { q: KeyQuestion; split: number } | null = null;
    for (const q of open) {
      const mine = output(landmarks, guess, q);
      const split = rivals.filter((id) => output(landmarks, id, q) !== mine).length;
      if (split > 0 && (!pick || split > pick.split)) pick = { q, split };
    }
    return pick?.q ?? null;
  }
  // Only variants of one layout left (linux-dk, linux-dk-mac, ...): the plain one is
  // nearly always right, and Adjust is there for the rest. Don't make people press more.
  const family = new Set(candidates.map(familyOf));
  if (family.size === 1) return null;
  let best: { q: KeyQuestion; largest: number; groups: number } | null = null;
  for (const q of KEY_QUESTIONS) {
    if (asked.includes(q.code)) continue;
    const groups = new Map<string, number>();
    for (const id of candidates) {
      const v = output(landmarks, id, q);
      groups.set(v, (groups.get(v) ?? 0) + 1);
    }
    if (groups.size < 2) continue;
    const largest = Math.max(...groups.values());
    // Smallest worst case wins; ties go to the earlier, easier-to-find key.
    if (!best || largest < best.largest) best = { q, largest, groups: groups.size };
  }
  return best?.q ?? null;
}

export interface KeyAnswer {
  code: string;
  key: string;
  shiftKey: boolean;
}

/** Candidates that type `key` on `code`, or null if none do (a slip, or a layout we don't have). */
export function narrow(candidates: readonly string[], landmarks: Landmarks, answer: KeyAnswer): string[] | null {
  const i = landmarks.codes.indexOf(answer.code);
  // Judge by the layer the user actually pressed, not the one we asked for:
  // Swiss French has ö on Shift of the key where Swiss German has it plain.
  const left = candidates.filter((id) => {
    const lm = landmarks.layouts[id];
    const v = (answer.shiftKey ? lm?.s[i] : lm?.n[i]) ?? '';
    // Caps Lock flips letters, so compare them without case.
    return v !== '' && (matches(v, answer) || (/\p{L}/u.test(v) && v.toLowerCase() === answer.key.toLowerCase()));
  });
  return left.length ? left : null;
}

export function pickLayout(candidates: readonly string[], os: OS, languages: readonly string[], guess?: string): string | null {
  if (guess && candidates.includes(guess)) return guess;
  return rankLayouts(candidates, os, languages)[0] ?? null;
}

export interface ProgressInput {
  landmarks: Landmarks;
  os: OS;
  languages: readonly string[];
  /** The layout the browser language points at. */
  guess: string;
  /** Layouts that fit Chromium's layout map; empty when there is no map. */
  mapped: readonly string[];
  answers: readonly KeyAnswer[];
  /** Keys the person could not find. */
  skipped?: readonly string[];
  gaveUp?: boolean;
}

export interface Progress {
  /** The next key to ask about, or null when asking more would not help. */
  question: KeyQuestion | null;
  /** The layout to use if we stop here. */
  pick: string;
  how: 'map' | 'keys' | 'language';
  /** Layouts that still fit everything seen. */
  candidates: string[];
}

/** Where the first-visit setup stands, worked out from scratch from what we know so far. */
export function progress({ landmarks, os, languages, guess, mapped, answers, skipped = [], gaveUp = false }: ProgressInput): Progress {
  let candidates = startingCandidates(landmarks, os, mapped);
  for (const a of answers) candidates = narrow(candidates, landmarks, a) ?? candidates;
  // When the layout map and the browser language agree, there is nothing worth asking.
  const agreed = answers.length === 0 && mapped.includes(guess);
  const asked = [...answers.map((a) => a.code), ...skipped];
  return {
    question: gaveUp || agreed ? null : nextKeyQuestion(candidates, landmarks, asked, guess),
    pick: pickLayout(candidates, os, languages, guess) ?? guess,
    how: answers.length ? 'keys' : mapped.length ? 'map' : 'language',
    candidates,
  };
}
