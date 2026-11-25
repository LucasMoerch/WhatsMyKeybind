// Regenerates tests/fixtures/normalized from tests/fixtures/raw. Review the diff before committing.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { LayoutSchema } from '../src/domain/schemas';
import { buildFixtureLayouts } from './lib/fixtures';

const outDir = join(import.meta.dirname, '..', 'tests', 'fixtures', 'normalized');
mkdirSync(outDir, { recursive: true });
for (const [id, layout] of Object.entries(buildFixtureLayouts())) {
  LayoutSchema.parse(layout);
  writeFileSync(join(outDir, `${id}.json`), JSON.stringify(layout, null, 2) + '\n');
  console.log(`wrote ${id}`);
}
