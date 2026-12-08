// @vitest-environment node
// Validates the full generated dataset in public/data. It needs `pnpm sync:layouts`
// first; without it the test is reported as skipped instead of silently passing.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { LandmarksSchema, LayoutSchema, LayoutsIndexSchema, SymbolsIndexSchema } from '../../src/domain/schemas';

const DATA = join(__dirname, '..', '..', 'public', 'data');

it('D-GEN-6 every generated file validates and there are at least 100 layouts', ({ skip }) => {
  if (!existsSync(join(DATA, 'layouts-index.json'))) skip('public/data is empty: run `pnpm sync:layouts` to validate the full dataset');
  const index = LayoutsIndexSchema.parse(JSON.parse(readFileSync(join(DATA, 'layouts-index.json'), 'utf8')));
  expect(index.length).toBeGreaterThanOrEqual(100);
  for (const entry of index) {
    const layout = LayoutSchema.parse(JSON.parse(readFileSync(join(DATA, 'layouts', `${entry.id}.json`), 'utf8')));
    expect(layout.id).toBe(entry.id);
    expect(layout.os).toBe(entry.os);
  }
  SymbolsIndexSchema.parse(JSON.parse(readFileSync(join(DATA, 'symbols-index.json'), 'utf8')));
  LandmarksSchema.parse(JSON.parse(readFileSync(join(DATA, 'landmarks.json'), 'utf8')));
});

it('each computer has its own landmarks file with only its own keyboards', ({ skip }) => {
  if (!existsSync(join(DATA, 'layouts-index.json'))) skip('public/data is empty: run `pnpm sync:layouts`');
  const index = LayoutsIndexSchema.parse(JSON.parse(readFileSync(join(DATA, 'layouts-index.json'), 'utf8')));
  for (const os of ['windows', 'macos', 'linux'] as const) {
    const lm = LandmarksSchema.parse(JSON.parse(readFileSync(join(DATA, `landmarks-${os}.json`), 'utf8')));
    expect(Object.keys(lm.layouts).sort()).toEqual(index.filter((l) => l.os === os).map((l) => l.id).sort());
  }
});
