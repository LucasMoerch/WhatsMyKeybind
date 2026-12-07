import { describe, expect, it } from 'vitest';
import { composeFor, otherWays, wayText as text, type Way } from '../../src/domain/otherWays';

const wayText = (w: Way | undefined) => (w ? text(w) : '');

describe('other ways to type a character with no key', () => {
  it('Linux: Compose sequence first when one exists, then the code', () => {
    const ways = otherWays('—', 'linux', 'EM DASH');
    expect(ways.map((w) => w.id)).toEqual(['compose', 'code']);
    expect(wayText(ways[0])).toBe('Press Compose, then type - - -');
    expect(wayText(ways[1])).toBe('Ctrl + Shift + U, type 2 0 1 4, then press Space');
  });

  it('Linux: no Compose line for a character the table does not have', () => {
    expect(otherWays('✓', 'linux').map((w) => w.id)).toEqual(['code']);
  });

  it('Windows: the symbol panel, plus the Alt code when the character has one', () => {
    const ways = otherWays('—', 'windows', 'EM DASH');
    expect(ways.map((w) => w.id)).toEqual(['panel', 'altcode']);
    expect(wayText(ways[1])).toBe('Hold Alt, type 0 1 5 1 on the number pad, then let go of Alt.');
    expect(otherWays('✓', 'windows').map((w) => w.id)).toEqual(['panel', 'altx']);
    expect(wayText(otherWays('≠', 'windows')[1])).toBe('Type 2 2 6 0, then press Alt + X. Word turns the code into the symbol.');
  });

  it('Mac: the Character Viewer, searched by a readable name', () => {
    expect(wayText(otherWays('—', 'macos', 'EM DASH')[0])).toContain('Search for "em dash"');
  });

  it('Compose sequences come from the X11 table', () => {
    expect(composeFor('€')).toEqual(['=', 'e']);
    expect(composeFor('ø')).toEqual(['/', 'o']);
    expect(composeFor('√')).toEqual(['v', '/']);
    expect(composeFor('π')).toBeUndefined();
  });
});
