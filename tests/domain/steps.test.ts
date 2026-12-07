import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PLAIN, plainName, sameOn } from '../../src/domain/plain';
import { resolve } from '../../src/domain/resolver';
import { mapKeys, stepsFor, whereIs } from '../../src/domain/steps';
import type { Layout, LayoutsIndex } from '../../src/domain/types';
import { layout, profile } from '../helpers';

const DATA = join(__dirname, '..', '..', 'public', 'data');
const synced = existsSync(join(DATA, 'layouts-index.json'));

describe('whereIs', () => {
  const iso = mapKeys({ os: 'linux', shape: 'iso' });
  const mac = mapKeys({ os: 'macos', shape: 'ansi' });

  it('places keys by row and by what is next to them', () => {
    expect(whereIs('AltRight', iso)).toBe('Bottom row, just right of the space bar');
    expect(whereIs('Space', iso)).toBe('The long bar at the bottom');
    expect(whereIs('Digit2', iso)).toBe('Top row, third from the left');
    expect(whereIs('ShiftLeft', iso)).toBe('Second row from the bottom, far left');
    expect(whereIs('IntlBackslash', iso)).toBe('Second row from the bottom, second from the left');
    expect(whereIs('Backspace', iso)).toBe('Top row, far right');
  });

  it('a one-row Enter moves the key next to it up, between Backspace and Enter', () => {
    const wide = mapKeys({ os: 'linux', shape: 'iso', wideEnter: true });
    expect(whereIs('Backslash', iso)).toBe('Middle row, far right');
    expect(whereIs('Backslash', wide)).toBe('Second row, far right');
    expect(wide.find((k) => k.code === 'Enter')).toMatchObject({ y: 2, h: 1, w: 2.25 });
    expect(wide.some((k) => k.isoEnter)).toBe(false);
    // Still an ISO board: the extra key by left Shift stays
    expect(whereIs('IntlBackslash', wide)).toBe('Second row from the bottom, second from the left');
  });

  it('knows a key the map does not have', () => {
    expect(whereIs('IntlBackslash', mac)).toBe('');
  });

  it('leaves out the F-row and the arrows', () => {
    expect(iso.some((k) => /^F\d|^Arrow/.test(k.code))).toBe(false);
    expect(Math.min(...iso.map((k) => k.y))).toBe(0);
  });
});

describe('stepsFor', () => {
  const keys = mapKeys({ os: 'linux', shape: 'iso' });
  const ctx = { profile: profile({ os: 'linux', physicalShape: 'iso', keycapLayoutId: 'linux-dk', osLayoutId: 'linux-dk' }), osLayout: layout('linux-dk') };

  it('holds the modifiers, then presses the key', () => {
    const steps = stepsFor(resolve('@', ctx).options[0], keys);
    expect(steps?.map((s) => `${s.verb} ${s.label}`)).toEqual(['Hold AltGr', 'Press 2']);
  });

  it('one key is one step', () => {
    expect(stepsFor(resolve('a', ctx).options[0], keys)).toHaveLength(1);
  });

  it('has nothing to draw when no key types it', () => {
    expect(stepsFor(resolve('✓', ctx).options[0], keys)).toBeNull();
  });
});

describe.skipIf(!synced)('plain names against the real data', () => {
  const index = synced ? (JSON.parse(readFileSync(join(DATA, 'layouts-index.json'), 'utf8')) as LayoutsIndex) : [];

  it('every common keyboard exists on every computer', () => {
    for (const p of PLAIN) for (const id of Object.values(p.ids)) expect(index.some((l) => l.id === id), id).toBe(true);
  });

  it('one name across computers, and the same keyboard when the computer changes', () => {
    expect(plainName('windows-en', index)).toBe('English (US)');
    expect(plainName('macos-en', index)).toBe('English (US)');
    expect(sameOn('linux', 'macos-da', index)).toBe('linux-dk');
    expect(sameOn('macos', 'windows-nb', index)).toBe('macos-nb');
  });
});

describe('accent key, then the space bar', () => {
  it('~ on Danish Linux is AltGr + ¨ and then space, even though the layout data has no space bar', () => {
    const keys = mapKeys({ os: 'linux', shape: 'iso' });
    const ctx = { profile: profile({ os: 'linux', physicalShape: 'iso', keycapLayoutId: 'linux-dk', osLayoutId: 'linux-dk' }), osLayout: layout('linux-dk') };
    const best = resolve('~', ctx).options[0];
    expect(best?.kind).toBe('deadKey');
    expect(stepsFor(best, keys)?.map((s) => `${s.verb} ${s.label}`)).toEqual(['Hold AltGr', 'Press ¨', 'Press the space bar']);
  });

  it('works the same way on Windows, where the layout does list the space bar', () => {
    const ctx = { profile: profile({ os: 'windows', physicalShape: 'iso', keycapLayoutId: 'windows-da', osLayoutId: 'windows-da' }), osLayout: layout('windows-da') };
    for (const c of ['~', '^', '`', '´', '¨']) expect(resolve(c, ctx).options[0]?.kind, c).not.toBe('unicode');
  });
});

describe.skipIf(!synced)('accent then space, on every keyboard we have', () => {
  it('never says no key types a character that an accent key and the space bar make', () => {
    const index = JSON.parse(readFileSync(join(DATA, 'layouts-index.json'), 'utf8')) as LayoutsIndex;
    const missed: string[] = [];
    for (const entry of index) {
      const l = JSON.parse(readFileSync(join(DATA, 'layouts', `${entry.id}.json`), 'utf8')) as Layout;
      const ctx = { profile: profile({ os: l.os, physicalShape: entry.defaultShape, keycapLayoutId: l.id, osLayoutId: l.id }), osLayout: l };
      for (const table of Object.values(l.deadKeys)) {
        const c = table[' '];
        if (c && resolve(c, ctx).options[0]?.kind === 'unicode') missed.push(`${l.id} ${c}`);
      }
    }
    expect(missed).toEqual([]);
  });
});

describe.skipIf(!synced)('Brazilian ABNT2 keyboards', () => {
  const index = synced ? (JSON.parse(readFileSync(join(DATA, 'layouts-index.json'), 'utf8')) as LayoutsIndex) : [];
  const load = (id: string) => JSON.parse(readFileSync(join(DATA, 'layouts', `${id}.json`), 'utf8')) as Layout;

  it('are drawn with their own / ? key, and / is one press of it, not AltGr + Q', () => {
    for (const id of ['windows-pt-var', 'linux-br', 'macos-pt-extended']) {
      const entry = index.find((l) => l.id === id);
      expect(entry?.defaultShape, id).toBe('abnt');
      const os = entry?.os ?? 'windows';
      const data = load(id);
      const keys = mapKeys({ os, shape: 'abnt' });
      const ctx = { profile: profile({ os, physicalShape: 'abnt', keycapLayoutId: id, osLayoutId: id }), osLayout: data, keycapLayout: data };
      const steps = stepsFor(resolve('/', ctx).options[0], keys);
      expect(steps?.map((s) => s.code), id).toEqual(['IntlRo']);
    }
  });

  it('only Japanese keyboards are JIS', () => {
    for (const l of index) if (l.defaultShape === 'jis') expect(l.locale, l.id).toMatch(/^(ja|jp)/);
  });
});
