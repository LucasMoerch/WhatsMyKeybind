// Nothing is saved between visits: the page works out the keyboard fresh each
// time. Within one visit (this tab, reloads included) we keep what the person told
// us, so a reload does not ask the key questions again.
import { OSES, SHAPES, type OS, type PhysicalShape } from '../domain/types';

export interface Detected {
  os: OS;
  layoutId: string;
  shape: PhysicalShape;
  /** map: read from the browser; keys: from key presses; language: a guess; you: picked by hand. */
  how: 'map' | 'keys' | 'language' | 'you';
  /** ISO/ANSI was taken from what is usual for the layout, not seen. */
  shapeAssumed?: boolean;
  /** One-row Enter on an otherwise ISO board. Only the person can tell us this; undefined until asked. */
  wideEnter?: boolean;
}

const KEY = 'wmk.keyboard.v1';
// Left behind by the old profile-based versions.
const OLD = ['wmk.profiles.v1', 'wmk.touched.v1', 'wmk.how.v1', 'wmk.onboarded.v1', 'wmk.keyboard.v1'];

export function recall(): Detected | null {
  try {
    OLD.forEach((k) => localStorage.removeItem(k));
    const v = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Partial<Detected> | null;
    // Anything could be in there (an older version, a hand edit), and a bad os or
    // shape would reach the resolver unchecked, so only take a value that looks whole.
    if (!v || typeof v !== 'object') return null;
    const ok =
      typeof v.layoutId === 'string' &&
      /^(macos|windows|linux)-[a-z0-9-]+$/.test(v.layoutId) &&
      v.layoutId.startsWith(`${v.os}-`) &&
      (OSES as readonly unknown[]).includes(v.os) &&
      (SHAPES as readonly unknown[]).includes(v.shape) &&
      ['map', 'keys', 'language', 'you'].includes(v.how as string) &&
      (v.wideEnter === undefined || typeof v.wideEnter === 'boolean');
    return ok ? (v as Detected) : null;
  } catch {
    return null;
  }
}

export function remember(d: Detected | null): void {
  try {
    // Guesses and browser readings are cheap to redo, so only keep what took the person effort.
    if (d && (d.how === 'keys' || d.how === 'you' || d.wideEnter !== undefined)) sessionStorage.setItem(KEY, JSON.stringify(d));
    else sessionStorage.removeItem(KEY);
  } catch {
    // Blocked storage: a reload just asks again.
  }
}
