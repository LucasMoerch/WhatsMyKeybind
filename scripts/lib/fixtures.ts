// Builds the normalised fixture layouts from the raw upstream copies in tests/fixtures/raw.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Layout } from '../../src/domain/types';
import { parseCldrKeyboard } from './cldr';
import { buildXkbLayout, createXkbResolver, parseKeysymHeader, parseXkbRegistry } from './xkb';

const RAW = join(import.meta.dirname, '..', '..', 'tests', 'fixtures', 'raw');
export const FIXTURE_CLDR_REF = 'release-43-1';
export const FIXTURE_XKB_REF = 'xkeyboard-config-2.41';

const CLDR_FILES = ['da-t-k0-osx.xml', 'en-t-k0-osx.xml', 'da-t-k0-windows.xml', 'en-t-k0-windows.xml', 'en-t-k0-windows-extended.xml'];
const XKB_LAYOUTS = [
  { name: 'dk', variant: null },
  { name: 'us', variant: null },
];

export function buildFixtureLayouts(): Record<string, Layout> {
  const out: Record<string, Layout> = {};
  for (const file of CLDR_FILES) {
    const l = parseCldrKeyboard(readFileSync(join(RAW, 'cldr', file), 'utf8'), { file, ref: FIXTURE_CLDR_REF });
    out[l.id] = l;
  }
  const keysyms = parseKeysymHeader(readFileSync(join(RAW, 'xkb', 'xkbcommon-keysyms.h'), 'utf8'));
  const resolver = createXkbResolver((name) => {
    try {
      return readFileSync(join(RAW, 'xkb', 'symbols', name), 'utf8');
    } catch {
      return null;
    }
  }, keysyms);
  const registry = parseXkbRegistry(readFileSync(join(RAW, 'xkb', 'base.xml'), 'utf8'));
  for (const want of XKB_LAYOUTS) {
    const entry = registry.find((r) => r.name === want.name && r.variant === want.variant);
    if (!entry) throw new Error(`fixture registry has no ${want.name}`);
    const l = buildXkbLayout(resolver, entry, FIXTURE_XKB_REF);
    out[l.id] = l;
  }
  return out;
}
