// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { buildLandmarks } from '../../src/domain/landmarks';
import { inferLayoutId, inferOs, shapeFromCode } from '../../src/domain/inference';
import type { LayoutsIndex } from '../../src/domain/types';
import { layout } from '../helpers';

const ids = ['macos-da', 'macos-en', 'windows-da', 'windows-en', 'windows-en-extended', 'linux-dk', 'linux-us'];
const index: LayoutsIndex = ids.map((id) => {
  const l = layout(id);
  return { id, os: l.os, name: l.name, locale: l.locale, region: null, defaultShape: id.includes('-en') || id === 'linux-us' ? 'ansi' : 'iso' };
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

  it('does not give English speakers in Canada or India a French or Devanagari layout', () => {
    const linux: LayoutsIndex = [
      { id: 'linux-us', os: 'linux', name: 'English (US)', locale: 'en', region: 'US', defaultShape: 'ansi' },
      { id: 'linux-gb', os: 'linux', name: 'English (UK)', locale: 'en', region: 'GB', defaultShape: 'iso' },
      { id: 'linux-ca', os: 'linux', name: 'French (Canada)', locale: 'fr', region: 'CA', defaultShape: 'iso' },
      { id: 'linux-in', os: 'linux', name: 'Indian', locale: 'in', region: 'IN', defaultShape: 'ansi' },
      { id: 'linux-be', os: 'linux', name: 'Belgian', locale: 'be', region: 'BE', defaultShape: 'iso' },
    ];
    expect(inferLayoutId('linux', ['en-CA'], linux)).toBe('linux-us');
    expect(inferLayoutId('linux', ['en-IN'], linux)).toBe('linux-us');
    expect(inferLayoutId('linux', ['en-GB'], linux)).toBe('linux-gb');
    expect(inferLayoutId('linux', ['fr-CA'], linux)).toBe('linux-ca');
    expect(inferLayoutId('linux', ['fr-BE'], linux)).toBe('linux-be');
  });

  it('learns the physical shape from keys only some shapes have', () => {
    expect(shapeFromCode('IntlBackslash', 'ansi', 'ansi')).toBe('iso');
    expect(shapeFromCode('IntlRo', 'jis', 'jis')).toBe('jis');
    expect(shapeFromCode('IntlYen', 'iso', 'iso')).toBe('jis');
    expect(shapeFromCode('KeyA', 'iso', 'iso')).toBeNull();
  });

  it('a Brazilian ABNT2 board is not mistaken for a Japanese one', () => {
    // The / ? key next to right Shift is IntlRo, the same code as the Japanese Ro key.
    expect(shapeFromCode('IntlRo', 'abnt', 'abnt')).toBe('abnt');
    expect(shapeFromCode('IntlRo', 'iso', 'iso')).toBe('abnt');
    // ABNT2 has the key left of Z too, so that press must not turn it back into ISO.
    expect(shapeFromCode('IntlBackslash', 'abnt', 'abnt')).toBeNull();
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
