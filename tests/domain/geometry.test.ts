// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { buildKeyboard, codeAt, fnHintFor, physicalCodes } from '../../src/domain/geometry';

const codes = (keys: { code: string }[]) => keys.map((k) => k.code);

describe('geometry', () => {
  it('D-GEO-1 shapes carry their specific keys', () => {
    const ansi = codes(buildKeyboard({ os: 'windows', shape: 'ansi', formFactor: 'tkl' }));
    const iso = codes(buildKeyboard({ os: 'windows', shape: 'iso', formFactor: 'tkl' }));
    const jis = codes(buildKeyboard({ os: 'windows', shape: 'jis', formFactor: 'tkl' }));
    expect(ansi).not.toContain('IntlBackslash');
    expect(iso).toContain('IntlBackslash');
    expect(jis).toEqual(expect.arrayContaining(['IntlYen', 'IntlRo', 'Convert', 'NonConvert']));
    expect(jis).not.toContain('IntlBackslash');
    for (const list of [ansi, iso, jis]) {
      expect(list.filter((c) => c === 'Backslash')).toHaveLength(1);
      expect(new Set(list).size).toBe(list.length);
    }
    expect(ansi).toEqual(expect.arrayContaining(['F1', 'F12', 'ArrowUp', 'Delete', 'Escape']));
  });

  it('D-GEO-1b a Brazilian ABNT2 board is ISO with one more key left of a short right Shift', () => {
    const abnt = buildKeyboard({ os: 'windows', shape: 'abnt', formFactor: 'tkl' });
    const list = codes(abnt);
    expect(list).toEqual(expect.arrayContaining(['IntlBackslash', 'IntlRo', 'Enter']));
    expect(list).not.toContain('IntlYen');
    expect(abnt.find((k) => k.code === 'Enter')?.isoEnter).toBe(true);
    const ro = abnt.find((k) => k.code === 'IntlRo');
    const shift = abnt.find((k) => k.code === 'ShiftRight');
    expect(ro && shift && ro.x + ro.w).toBe(shift?.x);
    // Same width as every other board, so the map does not change size.
    expect(shift && shift.x + shift.w).toBe(15);
  });

  it('D-GEO-1 60% omits the F-row, nav cluster and arrows and puts Escape top-left', () => {
    const sixty = buildKeyboard({ os: 'windows', shape: 'ansi', formFactor: '60' });
    const list = codes(sixty);
    for (const missing of ['F1', 'ArrowUp', 'Delete', 'Home', 'Backquote']) expect(list).not.toContain(missing);
    expect(sixty.find((k) => k.position === 'E00')?.code).toBe('Escape');
    expect(physicalCodes({ os: 'windows', shape: 'ansi', formFactor: '60' }).has('Backquote')).toBe(false);
    expect(fnHintFor('Backquote', { os: 'windows', shape: 'ansi', formFactor: '60' })).toMatch(/Fn \+ Esc/);
    expect(fnHintFor('Delete', { os: 'windows', shape: 'ansi', formFactor: '60' })).toMatch(/Fn \+ Backspace/);
    expect(fnHintFor('KeyA', { os: 'windows', shape: 'ansi', formFactor: '60' })).toBeNull();
    expect(fnHintFor('Backquote', { os: 'windows', shape: 'ansi', formFactor: 'tkl' })).toBeNull();
  });

  it('D-GEO-2 macOS ISO swaps the top-left key and the key left of Z', () => {
    expect(codeAt('E00', 'macos', 'iso')).toBe('IntlBackslash');
    expect(codeAt('B00', 'macos', 'iso')).toBe('Backquote');
    expect(codeAt('E00', 'windows', 'iso')).toBe('Backquote');
    expect(codeAt('E00', 'macos', 'ansi')).toBe('Backquote');
    const macIso = buildKeyboard({ os: 'macos', shape: 'iso', formFactor: 'tkl' });
    expect(macIso.find((k) => k.position === 'E00')?.code).toBe('IntlBackslash');
    // on a 60% mac ISO board, the code that E00 would emit moves to the Fn layer
    expect(fnHintFor('IntlBackslash', { os: 'macos', shape: 'iso', formFactor: '60' })).toMatch(/Fn \+ Esc/);
  });
});
