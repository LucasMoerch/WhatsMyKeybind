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
  const usable = typed.filter(
    (t) => !t.altKey && !t.ctrlKey && !t.metaKey && t.code !== 'Space' && landmarks.codes.includes(t.code) && (t.key === 'Dead' || Array.from(t.key).length === 1),
  );
  // Keys that type the same thing on every layout (most letters on QWERTY) prove little,
  // but they still rule out AZERTY, Dvorak and friends, so keep them.
  const explains = (id: string) => {
    const lm = landmarks.layouts[id];
    if (!lm) return false;
    return usable.every((t) => {
      const i = landmarks.codes.indexOf(t.code);
      const v = (t.shiftKey ? lm.s : lm.n)[i] ?? '';
      if (t.key === 'Dead') return v.startsWith('Dead:');
      if (v.startsWith('Dead:')) return v.slice(5) === t.key;
      // Caps Lock flips letters, so compare letters without case.
      return v === t.key || (v.length === 1 && /\p{L}/u.test(v) && v.toLowerCase() === t.key.toLowerCase());
    });
  };
  const langs = languages.map((l) => l.split('-')[0]?.toLowerCase() ?? '');
  const candidates = Object.keys(landmarks.layouts)
    .filter((id) => id.startsWith(`${os}-`) && explains(id))
    .sort((a, b) => {
      const rank = (id: string) => {
        const i = langs.findIndex((l) => l && id.startsWith(`${os}-${l}`));
        return i < 0 ? 99 : i;
      };
      // Prefer plain variants ("macos-da") over exotic ones ("macos-da-var").
      return rank(a) - rank(b) || a.split('-').length - b.split('-').length || a.localeCompare(b);
    });
  if (usable.length === 0) return { status: 'unknown', candidates, evidence: 0 };
  return { status: explains(currentId) ? 'confirmed' : 'contradicted', candidates, evidence: usable.length };
}
