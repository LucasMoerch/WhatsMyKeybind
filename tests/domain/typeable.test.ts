import { describe, expect, it } from 'vitest';
import { grouped, ownLetters, typeable } from '../../src/domain/typeable';
import { layout } from '../helpers';
import { symbolsIndex } from '../components/fixtures';

describe('what a keyboard can type', () => {
  it('finds the letters a Danish keyboard has and a US one lacks', () => {
    expect(ownLetters(layout('linux-dk'))).toEqual(['æ', 'ø', 'å']);
    expect(ownLetters(layout('linux-us'))).toEqual([]);
  });

  it('includes what the accent keys make', () => {
    const chars = typeable(layout('windows-en-extended'));
    expect(chars).toContain('ê');
    expect(chars).toContain('@');
    expect(chars.every((c) => c.trim() === c && c.length > 0)).toBe(true);
  });

  it('sorts into groups and leaves out plain letters and digits', () => {
    const groups = grouped(['a', '7', '@', '€', '{', 'ê', '≠'], symbolsIndex);
    expect(Object.fromEntries(groups.map((g) => [g.group, g.chars]))).toEqual({
      'Letters with marks': ['ê'],
      Money: ['€'],
      Brackets: ['{'],
      Punctuation: ['@'],
      Math: ['≠'],
    });
  });
});
