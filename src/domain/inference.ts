// Zero-input setup: everything we can work out about this computer without asking.
// Guesses only; the user can correct any of them in one tap.
import { prefilterByLayoutMap } from './calibration';
import type { Landmarks, LayoutsIndex, OS, PhysicalShape } from './types';
import type { ProfileInput } from './profileStore';

export function inferOs(userAgent: string): OS {
  if (/Android/.test(userAgent)) return 'windows';
  if (/Mac|iPhone|iPad/.test(userAgent)) return 'macos';
  if (/Linux|X11|CrOS/.test(userAgent)) return 'linux';
  return 'windows';
}

// XKB layouts are named after countries, not languages.
const LINUX_BY_LANG: Record<string, string> = { en: 'us', da: 'dk', sv: 'se', nb: 'no', nn: 'no', ja: 'jp', ko: 'kr', cs: 'cz', el: 'gr', uk: 'ua', et: 'ee', sl: 'si', sq: 'al' };

// Rough order of how many people type on each layout family. Holds both XKB country
// codes and CLDR language codes, since ids use one or the other.
export const COMMON = ['us', 'en', 'gb', 'de', 'fr', 'es', 'it', 'br', 'pt', 'ru', 'pl', 'tr', 'se', 'sv', 'dk', 'da', 'no', 'nb', 'nl', 'cz', 'cs', 'hu', 'fi', 'ch', 'be', 'at', 'latam', 'ca'];

export interface LayoutMapHint {
  map: ReadonlyMap<string, string>;
  landmarks: Landmarks;
}

export function inferLayoutId(os: OS, languages: readonly string[], index: LayoutsIndex, hint?: LayoutMapHint): string {
  const ofOs = index.filter((l) => l.os === os);
  const has = (id: string) => ofOs.some((l) => l.id === id);

  if (hint) {
    const matches = prefilterByLayoutMap(hint.map, hint.landmarks, os);
    if (matches.length) {
      // Several layouts can agree on the base layer; let the language break the tie.
      const byLang = languages.map((t) => matches.find((id) => id.startsWith(`${os}-${t.split('-')[0]?.toLowerCase()}`))).find(Boolean);
      return byLang ?? matches[0] ?? '';
    }
  }

  for (const tag of languages) {
    const [lang = '', region = ''] = tag.toLowerCase().split('-');
    const candidates =
      os === 'linux'
        ? [`linux-${region}`, `linux-${LINUX_BY_LANG[lang] ?? lang}`]
        : [`${os}-${lang}-${region}`, `${os}-${lang}`];
    // "en" alone should not become linux-en-whatever: only exact ids count.
    const found = candidates.find((id) => id !== `${os}-` && has(id));
    if (found) return found;
  }
  const fallback = os === 'linux' ? 'linux-us' : `${os}-en`;
  return has(fallback) ? fallback : (ofOs[0]?.id ?? '');
}

export function shapeFromCode(code: string): PhysicalShape | null {
  if (code === 'IntlBackslash') return 'iso';
  if (code === 'IntlRo' || code === 'IntlYen') return 'jis';
  return null;
}

export interface InferInput {
  userAgent: string;
  languages: readonly string[];
  index: LayoutsIndex;
  hint?: LayoutMapHint;
}

export function inferSetup({ userAgent, languages, index, hint }: InferInput): ProfileInput {
  const os = inferOs(userAgent);
  const osLayoutId = inferLayoutId(os, languages, index, hint);
  const shape = index.find((l) => l.id === osLayoutId)?.defaultShape ?? 'ansi';
  return { name: 'This computer', os, osLayoutId, keycapLayoutId: osLayoutId, physicalShape: shape, formFactor: 'tkl', modifierSwaps: {} };
}

export interface TypedKey {
  code: string;
  key: string;
  shiftKey: boolean;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  /** Linux and macOS browsers report AltGr as its own modifier with altKey false. */
  altGraph?: boolean;
}

export interface LearnResult {
  /** confirmed: the current layout explains every key seen; contradicted: it does not. */
  status: 'unknown' | 'confirmed' | 'contradicted';
  /** Layouts of this OS that explain every key seen, best guess first. */
  candidates: string[];
  /** How many keypresses were usable evidence. */
  evidence: number;
}

/**
 * Passive layout check from ordinary typing (including typing in the search box).
 * Only plain and Shift presses count; Option/AltGr and shortcuts are ignored because
 * landmarks only carry the base and shift layers.
 */
export function learnLayout(typed: readonly TypedKey[], landmarks: Landmarks, os: OS, currentId: string, languages: readonly string[] = []): LearnResult {
  const ofOs = Object.keys(landmarks.layouts).filter((id) => id.startsWith(`${os}-`));
  const fits = (id: string, t: TypedKey) => {
    const lm = landmarks.layouts[id];
    if (!lm) return false;
    const i = landmarks.codes.indexOf(t.code);
    const v = (t.shiftKey ? lm.s : lm.n)[i] ?? '';
    if (t.key === 'Dead') return v.startsWith('Dead:');
    if (v.startsWith('Dead:')) return v.slice(5) === t.key;
    // Caps Lock flips letters, so compare letters without case.
    return v === t.key || (v.length === 1 && /\p{L}/u.test(v) && v.toLowerCase() === t.key.toLowerCase());
  };
  const usable = typed.filter(
    (t) =>
      !t.altKey &&
      !t.altGraph &&
      !t.ctrlKey &&
      !t.metaKey &&
      t.code !== 'Space' &&
      landmarks.codes.includes(t.code) &&
      (t.key === 'Dead' || Array.from(t.key).length === 1) &&
      // A press no layout can explain is noise (an AltGr the browser didn't flag, a
      // compose sequence, an IME). Counting it would rule out every layout for good.
      ofOs.some((id) => fits(id, t)),
  );
  // Keys that type the same thing on every layout (most letters on QWERTY) prove little,
  // but they still rule out AZERTY, Dvorak and friends, so keep them.
  const explains = (id: string) => usable.every((t) => fits(id, t));
  const candidates = rankLayouts(ofOs.filter(explains), os, languages);
  if (usable.length === 0) return { status: 'unknown', candidates, evidence: 0 };
  return { status: explains(currentId) ? 'confirmed' : 'contradicted', candidates, evidence: usable.length };
}

/** Best guess first: the browser's languages, then plain variants ("linux-dk") over exotic ones ("linux-dk-mac"). */
export function rankLayouts(ids: readonly string[], os: OS, languages: readonly string[]): string[] {
  const langs = languages.map((l) => {
    const lang = l.split('-')[0]?.toLowerCase() ?? '';
    return os === 'linux' ? (LINUX_BY_LANG[lang] ?? lang) : lang;
  });
  const rank = (id: string) => {
    const i = langs.findIndex((l) => l && id.startsWith(`${os}-${l}`));
    return i < 0 ? 99 : i;
  };
  // When the language says nothing, the more common layout of identical twins wins
  // (German over Austrian, Swedish over Finnish), rather than the alphabet.
  const common = (id: string) => {
    const i = COMMON.indexOf(id.split('-')[1] ?? '');
    return i < 0 ? 99 : i;
  };
  return [...ids].sort((a, b) => rank(a) - rank(b) || a.split('-').length - b.split('-').length || common(a) - common(b) || a.localeCompare(b));
}
