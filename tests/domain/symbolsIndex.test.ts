// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { buildSymbolsIndex, parseAnnotations, parseUnicodeData } from '../../scripts/lib/symbols';
import { SymbolsIndexSchema } from '../../src/domain/schemas';

const UNICODE_DATA = [
  '0040;COMMERCIAL AT;Po;0;ON;;;;;N;;;;;',
  '007B;LEFT CURLY BRACKET;Ps;0;ON;;;;;Y;OPENING CURLY BRACKET;;;;',
  '00F8;LATIN SMALL LETTER O WITH STROKE;Ll;0;L;;;;;N;LATIN SMALL LETTER O SLASH;;00D8;;00D8',
  '00E9;LATIN SMALL LETTER E WITH ACUTE;Ll;0;L;0065 0301;;;;N;LATIN SMALL LETTER E ACUTE;;00C9;;00C9',
  '20AC;EURO SIGN;Sc;0;ET;;;;;N;;;;;',
  '2192;RIGHTWARDS ARROW;Sm;0;ON;;;;;N;RIGHT ARROW;;;;',
  '00BD;VULGAR FRACTION ONE HALF;No;0;ON;<fraction> 0031 2044 0032;;;1/2;N;FRACTION ONE HALF;;;;',
  '0041;LATIN CAPITAL LETTER A;Lu;0;L;;;;;N;;;;0061;',
].join('\n');

const DA = `<ldml><annotations>
  <annotation cp="@">ampersat | at-tegn | commercial a | snabel-a</annotation>
  <annotation cp="@" type="tts">snabel-a</annotation>
</annotations></ldml>`;

describe('symbols index builder', () => {
  it('parses UnicodeData and CLDR annotations', () => {
    const names = parseUnicodeData(UNICODE_DATA);
    expect(names.get(0x40)).toEqual({ name: 'COMMERCIAL AT', gc: 'Po' });
    expect(parseAnnotations(DA).get('@')).toEqual(['ampersat', 'at-tegn', 'commercial a', 'snabel-a']);
  });

  it('builds categorised entries with aliases and leaves out plain ASCII letters', () => {
    const index = buildSymbolsIndex({ unicodeData: parseUnicodeData(UNICODE_DATA), annotations: [parseAnnotations(DA)] });
    expect(SymbolsIndexSchema.safeParse(index).success).toBe(true);
    const at = index.find((e) => e.c === '@');
    expect(at).toMatchObject({ cp: '0040', n: 'COMMERCIAL AT', g: ['punctuation'] });
    expect(at?.a).toEqual(expect.arrayContaining(['snabel-a', 'at sign']));
    expect(index.find((e) => e.c === '{')?.g).toContain('brackets');
    expect(index.find((e) => e.c === 'ø')?.g).toEqual(expect.arrayContaining(['nordic', 'accented']));
    expect(index.find((e) => e.c === 'é')?.g).toEqual(['accented']);
    expect(index.find((e) => e.c === '€')?.g).toEqual(['currency']);
    expect(index.find((e) => e.c === '→')?.g).toEqual(expect.arrayContaining(['arrows']));
    expect(index.find((e) => e.c === '½')?.g).toContain('superscript');
    expect(index.find((e) => e.c === 'A')).toBeUndefined();
  });
});
