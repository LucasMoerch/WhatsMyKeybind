// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { buildLandmarks } from '../../src/domain/landmarks';
import { inferLayoutId, inferOs, inferSetup, shapeFromCode } from '../../src/domain/inference';
import type { LayoutsIndex } from '../../src/domain/types';
import { layout } from '../helpers';

const ids = ['macos-da', 'macos-en', 'windows-da', 'windows-en', 'windows-en-extended', 'linux-dk', 'linux-us'];
const index: LayoutsIndex = ids.map((id) => {
  const l = layout(id);
  return { id, os: l.os, name: l.name, locale: l.locale, region: null, defaultShape: id.includes('-en') || id === 'linux-us' ? 'ansi' : 'iso', file: `layouts/${id}.json` };
});

describe('inference', () => {
  it('guesses the OS from the user agent', () => {
    expect(inferOs('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)')).toBe('macos');
    expect(inferOs('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBe('windows');
    expect(inferOs('Mozilla/5.0 (X11; Linux x86_64)')).toBe('linux');
    expect(inferOs('Mozilla/5.0 (Linux; Android 14)')).toBe('windows');
  });

  it('picks a layout from the browser languages, region first', () => {
    expect(inferLayoutId('macos', ['da-DK', 'en'], index)).toBe('macos-da');
    expect(inferLayoutId('linux', ['da-DK'], index)).toBe('linux-dk');
    expect(inferLayoutId('linux', ['en-US'], index)).toBe('linux-us');
    expect(inferLayoutId('windows', ['fr-FR', 'en-US'], index)).toBe('windows-en');
    expect(inferLayoutId('windows', [], index)).toBe('windows-en');
  });

  it('prefers the Chromium layout map over the language when it is conclusive', () => {
    const da = layout('macos-da');
    const map = new Map<string, string>();
    for (const [code, entry] of Object.entries(da.keys)) if (typeof entry.normal === 'string') map.set(code, entry.normal);
    const landmarks = buildLandmarks(ids.map(layout));
    expect(inferLayoutId('macos', ['en-US'], index, { map, landmarks })).toBe('macos-da');
  });

  it('builds a complete profile with no input', () => {
    const p = inferSetup({ userAgent: 'Macintosh', languages: ['da-DK'], index });
    expect(p).toEqual({
      name: 'This computer',
      os: 'macos',
      osLayoutId: 'macos-da',
      keycapLayoutId: 'macos-da',
      physicalShape: 'iso',
      formFactor: 'tkl',
      modifierSwaps: {},
    });
  });

  it('learns the physical shape from keys only some shapes have', () => {
    expect(shapeFromCode('IntlBackslash')).toBe('iso');
    expect(shapeFromCode('IntlRo')).toBe('jis');
    expect(shapeFromCode('IntlYen')).toBe('jis');
    expect(shapeFromCode('KeyA')).toBeNull();
  });
});

describe('learning the layout from typing', () => {
  const landmarks = buildLandmarks(ids.map(layout));
  const t = (code: string, key: string, shiftKey = false) => ({ code, key, shiftKey, altKey: false, ctrlKey: false, metaKey: false });

  it('confirms the guess when typing agrees', async () => {
    const { learnLayout } = await import('../../src/domain/inference');
    const r = learnLayout([t('KeyS', 's'), t('Semicolon', 'æ')], landmarks, 'macos', 'macos-da');
    expect(r.status).toBe('confirmed');
    expect(r.candidates).toEqual(['macos-da']);
  });

  it('catches an English UI on a Danish layout from one key press', async () => {
    const { learnLayout } = await import('../../src/domain/inference');
    const r = learnLayout([t('Semicolon', 'æ')], landmarks, 'macos', 'macos-en', ['en-US']);
    expect(r.status).toBe('contradicted');
    expect(r.candidates[0]).toBe('macos-da');
  });

  it('ignores Option/AltGr chords and shortcuts', async () => {
    const { learnLayout } = await import('../../src/domain/inference');
    const r = learnLayout([{ ...t('Backslash', '@'), altKey: true }, { ...t('KeyC', 'c'), metaKey: true }], landmarks, 'macos', 'macos-en');
    expect(r).toMatchObject({ status: 'unknown', evidence: 0 });
  });

  it('regression: AltGr+2 for @ on Linux Danish does not block learning', async () => {
    const { learnLayout } = await import('../../src/domain/inference');
    // Chrome and Firefox on Linux report AltGr with altKey false, AltGraph on.
    const at = { ...t('Digit2', '@'), altGraph: true };
    expect(learnLayout([at], landmarks, 'linux', 'linux-us', ['en-US'])).toMatchObject({ status: 'unknown', evidence: 0 });
    // Even if the browser forgets to flag AltGr, that press must not rule out every layout.
    const r = learnLayout([t('Digit2', '@'), t('Semicolon', 'æ')], landmarks, 'linux', 'linux-us', ['en-US']);
    expect(r.status).toBe('contradicted');
    expect(r.candidates[0]).toBe('linux-dk');
  });

  it('treats Caps Lock letters as the same letter', async () => {
    const { learnLayout } = await import('../../src/domain/inference');
    expect(learnLayout([t('KeyQ', 'Q')], landmarks, 'windows', 'windows-en').status).toBe('confirmed');
  });
});
