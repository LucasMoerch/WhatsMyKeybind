import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { KeyboardProfile, Layout } from '../src/domain/types';
import { LayoutSchema } from '../src/domain/schemas';

const FIXTURES = join(__dirname, 'fixtures');

export function fixturePath(...parts: string[]): string {
  return join(FIXTURES, ...parts);
}

export function readFixture(...parts: string[]): string {
  return readFileSync(fixturePath(...parts), 'utf8');
}

/** Normalised layouts produced from tests/fixtures/raw by `pnpm fixtures:update`. */
export function layout(id: string): Layout {
  return LayoutSchema.parse(JSON.parse(readFixture('normalized', `${id}.json`)));
}

export function profile(overrides: Partial<KeyboardProfile> = {}): KeyboardProfile {
  return {
    id: 'p1',
    name: 'Test board',
    os: 'macos',
    physicalShape: 'ansi',
    formFactor: 'tkl',
    keycapLayoutId: 'macos-en',
    osLayoutId: 'macos-da',
    modifierSwaps: {},
    ...overrides,
  };
}
