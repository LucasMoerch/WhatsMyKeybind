// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { adHocSymbol, searchSymbols } from '../../src/domain/symbols';
import type { SymbolsIndex } from '../../src/domain/types';

const index: SymbolsIndex = [
  { c: '@', cp: '0040', n: 'COMMERCIAL AT', a: ['at', 'at sign', 'snabel-a'], g: ['punctuation'] },
  { c: '{', cp: '007B', n: 'LEFT CURLY BRACKET', a: ['curly bracket', 'brace'], g: ['brackets'] },
  { c: '€', cp: '20AC', n: 'EURO SIGN', a: ['euro'], g: ['currency'] },
  { c: 'ø', cp: '00F8', n: 'LATIN SMALL LETTER O WITH STROKE', a: ['o slash'], g: ['nordic', 'accented'] },
  { c: '→', cp: '2192', n: 'RIGHTWARDS ARROW', a: ['right arrow'], g: ['arrows'] },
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
    expect(adHocSymbol('ǿ')).toMatchObject({ c: 'ǿ', cp: '01FF' });
    expect(adHocSymbol('😀')?.cp).toBe('1F600');
    expect(adHocSymbol('ab')).toBeNull();
  });
});
