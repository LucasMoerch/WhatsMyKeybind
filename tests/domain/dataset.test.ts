// @vitest-environment node
// Validates the full generated dataset in public/data. These only run after
// `pnpm sync:layouts`; without it the suite says so instead of silently passing.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LandmarksSchema, LayoutSchema, LayoutsIndexSchema, SymbolsIndexSchema } from '../../src/domain/schemas';

const DATA = join(__dirname, '..', '..', 'public', 'data');
const synced = existsSync(join(DATA, 'layouts-index.json'));

describe.skipIf(!synced)('generated dataset (run pnpm sync:layouts first)', () => {
  it('D-GEN-6 every generated file validates and there are at least 100 layouts', () => {
    const index = LayoutsIndexSchema.parse(JSON.parse(readFileSync(join(DATA, 'layouts-index.json'), 'utf8')));
    expect(index.length).toBeGreaterThanOrEqual(100);
    for (const entry of index) {
      const layout = LayoutSchema.parse(JSON.parse(readFileSync(join(DATA, entry.file), 'utf8')));
      expect(layout.id).toBe(entry.id);
      expect(layout.os).toBe(entry.os);
    }
    SymbolsIndexSchema.parse(JSON.parse(readFileSync(join(DATA, 'symbols-index.json'), 'utf8')));
    LandmarksSchema.parse(JSON.parse(readFileSync(join(DATA, 'landmarks.json'), 'utf8')));
  });
});

it.runIf(!synced)('D-GEN-6 is skipped because public/data has not been generated', () => {
  console.warn('public/data/layouts-index.json missing: run `pnpm sync:layouts` to validate the full dataset');
});
