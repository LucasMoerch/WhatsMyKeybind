// Keyboard names in plain words. The layout data names the same keyboard three
// ways ("US", "U.S.", "English (US)"), which means nothing to most people, so the
// common ones get one name each across every computer.
import type { LayoutsIndex, OS, PhysicalShape } from './types';

export interface PlainLayout {
  name: string;
  ids: Record<OS, string>;
}

export const PLAIN: readonly PlainLayout[] = [
  { name: 'Danish', ids: { linux: 'linux-dk', windows: 'windows-da', macos: 'macos-da' } },
  { name: 'Norwegian', ids: { linux: 'linux-no', windows: 'windows-nb', macos: 'macos-nb' } },
  { name: 'Swedish', ids: { linux: 'linux-se', windows: 'windows-sv', macos: 'macos-sv' } },
  { name: 'German', ids: { linux: 'linux-de', windows: 'windows-de', macos: 'macos-de' } },
  { name: 'English (US)', ids: { linux: 'linux-us', windows: 'windows-en', macos: 'macos-en' } },
  { name: 'English (UK)', ids: { linux: 'linux-gb', windows: 'windows-en-gb', macos: 'macos-en-gb' } },
  { name: 'French', ids: { linux: 'linux-fr', windows: 'windows-fr', macos: 'macos-fr' } },
];

const US: Record<OS, string> = { linux: 'linux-us', windows: 'windows-en', macos: 'macos-en' };

export const COMPUTER: Record<OS, string> = { windows: 'Windows', macos: 'Mac', linux: 'Linux' };

export function plainName(id: string, index: LayoutsIndex): string {
  return PLAIN.find((p) => Object.values(p.ids).includes(id))?.name ?? index.find((l) => l.id === id)?.name ?? id;
}

/** The same keyboard on another computer, falling back to the first common one. */
export function sameOn(os: OS, id: string, index: LayoutsIndex): string {
  const plain = PLAIN.find((p) => Object.values(p.ids).includes(id));
  if (plain) return plain.ids[os];
  const from = index.find((l) => l.id === id);
  const match = index.find((l) => l.os === os && l.locale === from?.locale && l.region === from.region) ?? index.find((l) => l.os === os && l.locale === from?.locale);
  return match?.id ?? US[os];
}

/** The usual physical shape for a layout. Unknown ids get ANSI, the plainest board, everywhere in the app. */
export const shapeOf = (index: LayoutsIndex, id: string): PhysicalShape => index.find((l) => l.id === id)?.defaultShape ?? 'ansi';
