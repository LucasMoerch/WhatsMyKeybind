import { SHORTCUTS } from '../../scripts/seo/shortcuts';
import { FIXES } from '../../scripts/seo/fixes';
import { codeFor, picturer } from '../../scripts/seo/keyboardPicture';
import type { OS } from '../../src/domain/types';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const OSES: OS[] = ['windows', 'macos', 'linux'];

describe('keyboard picture', () => {
  it('maps the key names the pages use to keys on the drawing', () => {
    expect(codeFor('Ctrl')).toBe('ControlLeft');
    expect(codeFor('Cmd')).toBe('MetaLeft');
    expect(codeFor('Option')).toBe('AltLeft');
    expect(codeFor('Right Shift')).toBe('ShiftRight');
    expect(codeFor('Z')).toBe('KeyZ');
    expect(codeFor('.')).toBe('Period');
    expect(codeFor("'")).toBe('Quote');
    expect(codeFor('PrtScn')).toBe('PrintScreen');
    expect(codeFor('Hyper')).toBeUndefined();
  });

  // A shortcut with no picture would quietly fall back to text, so every one is checked.
  it('draws every shortcut and fix that has keys', () => {
    for (const list of [SHORTCUTS, FIXES] as const)
      for (const item of list)
        for (const os of OSES) {
          const entry = item.os[os];
          if (!entry) continue;
          for (const w of entry.groups.flatMap((g) => g.ways)) {
            if (!w.keys.length) continue;
            expect(picturer(os, esc).figure(w), `${item.slug} on ${os}: ${JSON.stringify(w.keys)}`).toContain('<svg');
          }
        }
  });

  it('numbers the keys in the order to press them and says which to hold', () => {
    const p = picturer('macos', esc);
    const html = p.figure({ keys: [['Shift', 'Cmd', '4'], ['Space']] });
    expect(html).toContain('Hold Shift and Cmd, then press 4. Let go, then press Space.');
    // Only the full drawing; the phone close-ups repeat the same numbers.
    expect(html.split('kb-pieces')[0]?.match(/class="kb-n[^"]*">(\d[\d,]*)</g)?.map((m) => m.replace(/.*>/, '').replace('<', ''))).toEqual(['1', '2', '3', '4']);
    expect(p.defs()).toContain('id="kb-mac"');
  });

  it('uses the names printed on each computer', () => {
    const mac = picturer('macos', esc);
    mac.figure({ keys: [['Cmd', 'C']] });
    expect(mac.defs()).toContain('>Command<');
    expect(mac.defs()).toContain('>Option<');
    const linux = picturer('linux', esc);
    linux.figure({ keys: [['Super']] });
    expect(linux.defs()).toContain('>Super<');
    expect(linux.defs()).not.toContain('>Win<');
  });

  it('draws a laptop row with Fn only when the shortcut needs it', () => {
    const p = picturer('windows', esc);
    expect(p.figure({ keys: [['Fn', 'F5']] })).toContain('next to Ctrl');
    expect(p.defs()).toContain('kb-laptop-windows');
    expect(p.defs()).not.toContain('kb-pc-windows');
  });

  // Win at the bottom left and PrtScn at the top right left the phone zoom showing
  // nearly the whole board, too small to read at 320 px.
  it('gives a phone one close-up per end of the board when the keys are far apart', () => {
    const wide = picturer('windows', esc).figure({ keys: [['Win', 'PrtScn']] });
    expect(wide).toContain('kb-split');
    expect(wide.match(/class="kb-where">[^<]*/g)?.map((m) => m.replace(/.*>/, ''))).toEqual(['Bottom left of the keyboard', 'Top right of the keyboard']);
    expect(wide.match(/data-i="[^"]*"/g)).toEqual(['data-i="0"', 'data-i="1"']);
    const close = picturer('windows', esc).figure({ keys: [['Ctrl', 'C']] });
    expect(close).not.toContain('kb-split');
    expect(close).not.toContain('kb-pieces');
  });

  it('leaves a picture out rather than draw a key the board does not have', () => {
    expect(picturer('macos', esc).figure({ keys: [['Num Lock']] })).toBe('');
    expect(picturer('macos', esc).figure({ keys: [] })).toBe('');
  });
});
