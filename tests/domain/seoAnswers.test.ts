// @vitest-environment node
import { existsSync } from 'node:fs';
import { answer, Data } from '../../scripts/seo/answers';
import { KEYBOARDS } from '../../scripts/seo/catalog';

// The landing pages are built from the generated data, so these run against it.
// CI runs the unit tests before `pnpm sync:layouts`, so without the data they are
// reported as skipped, and CI runs them again after the sync.
const hasData = existsSync('public/data/layouts-index.json');
const data = hasData ? new Data('public/data') : (null as unknown as Data);

describe.skipIf(!hasData)('landing page answers', () => {
  it('every catalog keyboard points at a layout that exists', () => {
    for (const k of KEYBOARDS) for (const id of Object.values(k.ids)) expect(() => data.layout(id)).not.toThrow();
  });

  it('@ on a German keyboard', () => {
    expect(answer(data, 'windows-de', 'windows', '@').combo).toBe('AltGr + Q');
    expect(answer(data, 'macos-de', 'macos', '@').combo).toBe('Option + L');
  });

  it('names the right Alt on a US International keyboard, where both say Alt', () => {
    const a = answer(data, 'windows-en-extended', 'windows', '€');
    expect(a.combo).toBe('Right Alt + 5');
    expect(a.steps[0]?.label).toBe('Right Alt');
  });

  it('a dead key reads as two presses', () => {
    const a = answer(data, 'macos-en-extended-var', 'macos', 'é');
    expect(a.deadKey).toBe(true);
    expect(a.combo).toMatch(/, then E$/);
  });

  it('no key on US Windows for € falls back to the symbol panel', () => {
    const a = answer(data, 'windows-en', 'windows', '€', 'EURO SIGN');
    expect(a.kind).toBe('code');
    expect(a.fallback[0]).toMatch(/Win \+ \./);
  });
});
