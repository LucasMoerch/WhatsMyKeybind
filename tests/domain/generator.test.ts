// @vitest-environment node
import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cldrFileInfo, parseCldrKeyboard } from '../../scripts/lib/cldr';
import { parseKeysymHeader, parseXkbRegistry, buildXkbLayout, createXkbResolver } from '../../scripts/lib/xkb';
import { buildFixtureLayouts } from '../../scripts/lib/fixtures';
import { LayoutSchema } from '../../src/domain/schemas';
import { fixturePath, readFixture } from '../helpers';

const REF = 'release-43-1';

describe('CLDR parser', () => {
  it('D-GEN-1 maps ISO positions to codes and modifier sets to layers (macOS Danish)', () => {
    const l = parseCldrKeyboard(readFixture('raw', 'cldr', 'da-t-k0-osx.xml'), { file: 'da-t-k0-osx.xml', ref: REF });
    expect(LayoutSchema.safeParse(l).success).toBe(true);
    expect(l.id).toBe('macos-da');
    expect(l.os).toBe('macos');
    expect(l.name).toBe('Danish');
    // E00 is keycode 50, which the browser reports as Backquote
    expect(l.keys.Backquote?.normal).toBe('<');
    expect(l.keys.IntlBackslash?.normal).toBe('$');
    expect(l.keys.IntlBackslash?.shift).toBe('§');
    // Apple Danish puts @ on Option + the apostrophe key (keycode 42, D13)
    expect(l.keys.Backslash?.alt).toBe('@');
    expect(l.keys.Digit8?.shiftAlt).toBe('{');
    expect(l.keys.Space?.normal).toBe(' ');
    // escaped \u{22} in the source must be decoded
    expect(l.keys.Digit2?.shift).toBe('"');
  });

  it('D-GEN-2 detects dead keys from transforms', () => {
    const l = parseCldrKeyboard(readFixture('raw', 'cldr', 'da-t-k0-osx.xml'), { file: 'da-t-k0-osx.xml', ref: REF });
    expect(l.keys.BracketRight?.normal).toEqual({ dead: '¨' });
    expect(l.deadKeys['¨']?.u).toBe('ü');
    expect(l.deadKeys['´']?.e).toBe('é');
    // letters are never dead keys
    expect(l.keys.KeyA?.normal).toBe('a');
  });

  it('D-GEN-2 ignores outputs marked transform="no"', () => {
    const xml = `<keyboard locale="xx-t-k0-windows"><names><name value="Test"/></names>
      <keyMap><map iso="E01" to="^" transform="no"/><map iso="E02" to="^"/><map iso="C01" to="a"/></keyMap>
      <transforms type="simple"><transform from="^a" to="â"/></transforms></keyboard>`;
    const l = parseCldrKeyboard(xml, { file: 'xx-t-k0-windows.xml', ref: REF });
    expect(l.keys.Digit1?.normal).toBe('^');
    expect(l.keys.Digit2?.normal).toEqual({ dead: '^' });
  });

  it('D-GEN-3 maps Windows altR and ctrl+alt to the alt layer', () => {
    const l = parseCldrKeyboard(readFixture('raw', 'cldr', 'da-t-k0-windows.xml'), { file: 'da-t-k0-windows.xml', ref: REF });
    expect(l.os).toBe('windows');
    expect(l.keys.Digit2?.alt).toBe('@');
    expect(l.keys.Digit4?.alt).toBe('$');
    expect(l.keys.Backslash?.normal).toBe("'");
    const intl = parseCldrKeyboard(readFixture('raw', 'cldr', 'en-t-k0-windows-extended.xml'), {
      file: 'en-t-k0-windows-extended.xml',
      ref: REF,
    });
    expect(intl.id).toBe('windows-en-extended');
    expect(intl.name).toBe('United States-International');
    expect(intl.keys.Digit6?.shift).toEqual({ dead: '^' });
    expect(intl.keys.KeyE?.alt).toBe('é');
  });

  it('derives id, locale and region from CLDR file names', () => {
    expect(cldrFileInfo('de-CH-t-k0-osx.xml')).toMatchObject({ os: 'macos', locale: 'de', region: 'CH', id: 'macos-de-ch' });
    expect(cldrFileInfo('az-Cyrl-t-k0-windows.xml')).toMatchObject({ os: 'windows', locale: 'az-Cyrl', region: null, id: 'windows-az-cyrl' });
    expect(cldrFileInfo('en-t-k0-osx-dvorak-qwerty.xml')).toMatchObject({ id: 'macos-en-dvorak-qwerty', locale: 'en' });
    expect(cldrFileInfo('_platform.xml')).toBeNull();
  });
});

describe('XKB parser', () => {
  const keysyms = parseKeysymHeader(readFixture('raw', 'xkb', 'xkbcommon-keysyms.h'));
  const resolver = createXkbResolver((name) => {
    try {
      return readFixture('raw', 'xkb', 'symbols', name);
    } catch {
      return null;
    }
  }, keysyms);

  it('parses keysym names to characters', () => {
    expect(keysyms.get('at')).toBe('@');
    expect(keysyms.get('EuroSign')).toBe('€');
    expect(keysyms.get('aring')).toBe('å');
  });

  it('D-GEN-4 resolves includes, keysyms and levels for Danish', () => {
    const registry = parseXkbRegistry(readFixture('raw', 'xkb', 'base.xml'));
    const dk = registry.find((r) => r.name === 'dk' && r.variant === null);
    expect(dk).toMatchObject({ description: 'Danish', country: 'DK', language: 'da' });
    if (!dk) throw new Error('dk missing from registry');
    const l = buildXkbLayout(resolver, dk, 'xkeyboard-config-2.41');
    expect(LayoutSchema.safeParse(l).success).toBe(true);
    expect(l.id).toBe('linux-dk');
    // from latin(type2)
    expect(l.keys.Digit2?.alt).toBe('@');
    expect(l.keys.KeyQ?.normal).toBe('q');
    // from dk(basic) itself
    expect(l.keys.Backquote?.normal).toBe('½');
    expect(l.keys.IntlBackslash?.normal).toBe('<');
    expect(l.keys.Equal?.normal).toEqual({ dead: '´' });
    // dead keys compose through Unicode normalisation
    expect(l.deadKeys['´']?.e).toBe('é');
    expect(l.deadKeys['´']?.[' ']).toBe('´');
  });

  it('drops level 3 and 4 when the layout has no level3 switch', () => {
    const us = parseXkbRegistry(readFixture('raw', 'xkb', 'base.xml')).find((r) => r.name === 'us' && r.variant === null);
    if (!us) throw new Error('us missing from registry');
    const l = buildXkbLayout(resolver, us, 'xkeyboard-config-2.41');
    expect(l.keys.Digit2).toEqual({ normal: '2', shift: '@' });
  });
});

describe('normalised fixtures', () => {
  it('D-GEN-5 match the committed expected JSON', () => {
    const built = buildFixtureLayouts();
    const files = readdirSync(fixturePath('normalized')).filter((f) => f.endsWith('.json'));
    expect(files.length).toBeGreaterThanOrEqual(6);
    for (const f of files) {
      const id = f.replace(/\.json$/, '');
      expect(built[id], `fixture ${id}`).toEqual(JSON.parse(readFixture('normalized', f)));
    }
  });
});
