// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { adHocSymbol, searchSymbols } from '../../src/domain/symbols';
import type { SymbolsIndex } from '../../src/domain/types';

const index: SymbolsIndex = [
  { c: '@', n: 'COMMERCIAL AT', a: ['at', 'at sign', 'snabel-a'], g: ['punctuation'] },
  { c: '{', n: 'LEFT CURLY BRACKET', a: ['curly bracket', 'brace'], g: ['brackets'] },
  { c: '€', n: 'EURO SIGN', a: ['euro'], g: ['currency'] },
  { c: 'ø', n: 'LATIN SMALL LETTER O WITH STROKE', a: ['o slash'], g: ['nordic', 'accented'] },
  { c: '→', n: 'RIGHTWARDS ARROW', a: ['right arrow'], g: ['arrows'] },
];

const chars = (q: string) => searchSymbols(index, q).map((s) => s.c);

describe('symbol search', () => {
  it('D-SYM-1 finds @ by glyph, name, hex, U+ form, alias and category', () => {
    expect(chars('@')[0]).toBe('@');
    expect(chars('commercial at')[0]).toBe('@');
    expect(chars('0040')[0]).toBe('@');
    expect(chars('U+0040')[0]).toBe('@');
    expect(chars('snabel')[0]).toBe('@');
    expect(chars('punctuation')).toContain('@');
    expect(chars('nordic')).toEqual(['ø']);
    expect(chars('ARROW')).toEqual(['→']);
  });

  it('ranks exact alias matches above partial name matches', () => {
    expect(chars('euro')[0]).toBe('€');
  });

  it('returns nothing for an empty query', () => {
    expect(searchSymbols(index, '   ')).toEqual([]);
  });

  it('D-SYM-2 a glyph that is not indexed becomes an ad-hoc entry', () => {
    expect(chars('ǿ')).toEqual(['ǿ']);
    expect(adHocSymbol('ǿ')).toMatchObject({ c: 'ǿ', n: 'U+01FF' });
    expect(adHocSymbol('😀')?.n).toBe('U+1F600');
    expect(adHocSymbol('ab')).toBeNull();
  });

  it('short words are words, not code points, and whole words in a name win', () => {
    const real: SymbolsIndex = [
      ...index,
      { c: '®', n: 'REGISTERED SIGN', a: ['registered'], g: ['typography'] },
      { c: 'æ', n: 'LATIN SMALL LETTER AE', a: [], g: ['nordic'] },
      { c: '|', n: 'VERTICAL LINE', a: ['pipe', 'bar'], g: ['math'] },
      { c: 'π', n: 'GREEK SMALL LETTER PI', a: [], g: ['greek'] },
      { c: '<', n: 'LESS-THAN SIGN', a: ['less'], g: ['math'] },
      { c: 'é', n: 'LATIN SMALL LETTER E WITH ACUTE', a: [], g: ['accented'] },
    ];
    const top = (q: string) => searchSymbols(real, q)[0]?.c;
    expect(top('ae')).toBe('æ');
    expect(top('pi')).toBe('π');
    expect(top('ss')).toBe('ß');
    expect(top('U+AE')).toBe('®');
    expect(top('00ae')).toBe('®');
    // e followed by a combining acute, as some keyboards and pastes produce it.
    expect(top('e\u0301')).toBe('é');
  });
});
