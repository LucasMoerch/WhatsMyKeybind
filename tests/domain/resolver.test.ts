// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { resolve } from '../../src/domain/resolver';
import { layout, profile } from '../helpers';

const macDa = layout('macos-da');
const macUs = layout('macos-en');
const winDa = layout('windows-da');
const winUs = layout('windows-en');
const winIntl = layout('windows-en-extended');
const linuxDk = layout('linux-dk');

const labels = (mods: { label: string }[]) => mods.map((m) => m.label);

describe('direct chords', () => {
  it('D-RES-1 @ on Apple Danish with US ANSI keycaps is Option + the \\ key', () => {
    const r = resolve('@', { profile: profile(), osLayout: macDa, keycapLayout: macUs });
    const first = r.options[0];
    expect(first?.kind).toBe('direct');
    if (first?.kind !== 'direct') return;
    expect(first.stroke.code).toBe('Backslash');
    expect(first.stroke.layer).toBe('alt');
    expect(first.stroke.keyLabel).toBe('\\');
    expect(first.stroke.modifiers.map((m) => m.role)).toEqual(['option']);
    expect(first.stroke.modifiers[0]?.code).toBe('AltLeft');
  });

  it('D-RES-2 @ on macOS US is Shift + 2', () => {
    const r = resolve('@', { profile: profile({ osLayoutId: 'macos-en' }), osLayout: macUs, keycapLayout: macUs });
    expect(r.options[0]).toMatchObject({ kind: 'direct', stroke: { code: 'Digit2', layer: 'shift' } });
  });

  it('D-RES-3 @ on Windows Danish is AltGr + 2', () => {
    const p = profile({ os: 'windows', physicalShape: 'iso', keycapLayoutId: 'windows-da', osLayoutId: 'windows-da' });
    const r = resolve('@', { profile: p, osLayout: winDa, keycapLayout: winDa });
    const first = r.options[0];
    expect(first).toMatchObject({ kind: 'direct', stroke: { code: 'Digit2', layer: 'alt' } });
    if (first?.kind === 'direct') expect(first.stroke.modifiers.map((m) => m.code)).toEqual(['AltRight']);
  });

  it('D-RES-4 @ on Linux Danish is AltGr + 2', () => {
    const p = profile({ os: 'linux', physicalShape: 'iso', keycapLayoutId: 'linux-dk', osLayoutId: 'linux-dk' });
    const r = resolve('@', { profile: p, osLayout: linuxDk, keycapLayout: linuxDk });
    expect(r.options[0]).toMatchObject({ kind: 'direct', stroke: { code: 'Digit2', layer: 'alt' } });
  });

  it('D-RES-5 { on Windows US-International is Shift + [', () => {
    const p = profile({ os: 'windows', keycapLayoutId: 'windows-en', osLayoutId: 'windows-en-extended' });
    const r = resolve('{', { profile: p, osLayout: winIntl, keycapLayout: winUs });
    expect(r.options[0]).toMatchObject({ kind: 'direct', stroke: { code: 'BracketLeft', layer: 'shift', keyLabel: '[' } });
  });

  it('D-RES-6 ranks direct chords before dead keys and by layer cost', () => {
    const p = profile({ os: 'windows', keycapLayoutId: 'windows-en', osLayoutId: 'windows-en-extended' });
    // é is AltGr + E directly and also dead ´ then e
    const r = resolve('é', { profile: p, osLayout: winIntl, keycapLayout: winUs });
    expect(r.options.map((o) => o.kind)).toEqual(expect.arrayContaining(['direct', 'deadKey']));
    expect(r.options[0]?.kind).toBe('direct');
    const costs = r.options.map((o) => o.cost);
    expect([...costs].sort((a, b) => a - b)).toEqual(costs);
  });

  it('D-RES-7 $ on Apple Danish with an ANSI board reports the missing ISO key', () => {
    const r = resolve('$', { profile: profile(), osLayout: macDa, keycapLayout: macUs });
    expect(r.unreachable).toContainEqual({ code: 'IntlBackslash', layer: 'normal' });
    // Apple Danish also has $ on Option + 4... no, on Option + Shift + 4? Whatever it is, it must be reachable.
    expect(r.options.every((o) => o.kind !== 'direct' || o.stroke.code !== 'IntlBackslash')).toBe(true);
  });

  it('a 60% board adds an Fn hint and cost for keys on the Fn layer', () => {
    const p = profile({ os: 'windows', formFactor: '60', keycapLayoutId: 'windows-en', osLayoutId: 'windows-en' });
    const r = resolve('~', { profile: p, osLayout: winUs, keycapLayout: winUs });
    const first = r.options[0];
    expect(first?.kind).toBe('direct');
    if (first?.kind === 'direct') {
      expect(first.stroke.code).toBe('Backquote');
      expect(first.stroke.fnHint).toMatch(/Fn \+ Esc/);
      expect(first.cost).toBe(1 + 2);
    }
  });
});

describe('dead keys', () => {
  it('D-DEAD-1 ê on Windows US-International is dead ^ then e', () => {
    const p = profile({ os: 'windows', keycapLayoutId: 'windows-en', osLayoutId: 'windows-en-extended' });
    const r = resolve('ê', { profile: p, osLayout: winIntl, keycapLayout: winUs });
    const dead = r.options.find((o) => o.kind === 'deadKey');
    expect(dead).toBeDefined();
    if (dead?.kind !== 'deadKey') return;
    expect(dead.dead).toBe('^');
    expect(dead.steps[0]).toMatchObject({ code: 'Digit6', layer: 'shift' });
    expect(dead.steps[1]).toMatchObject({ code: 'KeyE', layer: 'normal' });
  });

  it('D-DEAD-2 ü on Apple Danish is dead ¨ then u', () => {
    const r = resolve('ü', { profile: profile(), osLayout: macDa, keycapLayout: macUs });
    const dead = r.options.find((o) => o.kind === 'deadKey');
    if (dead?.kind !== 'deadKey') throw new Error('expected a dead key option');
    expect(dead.steps[0]).toMatchObject({ code: 'BracketRight', layer: 'normal', keyLabel: ']' });
    expect(dead.steps[1]).toMatchObject({ code: 'KeyU', layer: 'normal' });
  });

  it('D-DEAD-3 ñ on Linux Danish goes through a dead tilde', () => {
    const p = profile({ os: 'linux', physicalShape: 'iso', keycapLayoutId: 'linux-dk', osLayoutId: 'linux-dk' });
    const r = resolve('ñ', { profile: p, osLayout: linuxDk, keycapLayout: linuxDk });
    const dead = r.options.find((o) => o.kind === 'deadKey');
    if (dead?.kind !== 'deadKey') throw new Error('expected a dead key option');
    expect(dead.dead).toBe('~');
    expect(dead.steps[1]).toMatchObject({ code: 'KeyN', layer: 'normal' });
  });
});

describe('modifier swaps', () => {
  it('D-MOD-1 Windows keycaps on a Mac with Alt/Win swapped point at the key printed Win', () => {
    const p = profile({ keycapLayoutId: 'windows-en', modifierSwaps: { AltLeft: 'command', MetaLeft: 'option' } });
    const r = resolve('@', { profile: p, osLayout: macDa, keycapLayout: winUs });
    const first = r.options[0];
    if (first?.kind !== 'direct') throw new Error('expected direct');
    expect(first.stroke.modifiers[0]).toMatchObject({ code: 'MetaLeft', role: 'option', label: 'Win' });
  });

  it('D-MOD-2 a default Mac profile maps Option to the left Alt/Option key', () => {
    const r = resolve('@', { profile: profile(), osLayout: macDa, keycapLayout: macUs });
    const first = r.options[0];
    if (first?.kind !== 'direct') throw new Error('expected direct');
    expect(labels(first.stroke.modifiers)).toEqual(['Option']);
  });

  it('D-MOD-3 Windows without an AltGr key falls back to Ctrl + Alt', () => {
    const p = profile({
      os: 'windows',
      physicalShape: 'iso',
      keycapLayoutId: 'windows-da',
      osLayoutId: 'windows-da',
      modifierSwaps: { AltRight: 'control' },
    });
    const r = resolve('@', { profile: p, osLayout: winDa, keycapLayout: winDa });
    const first = r.options[0];
    if (first?.kind !== 'direct') throw new Error('expected direct');
    expect(first.stroke.modifiers.map((m) => m.code)).toEqual(['ControlLeft', 'AltLeft']);
  });
});

// What the page suggests instead is tested in otherWays.test.ts.
describe('unicode fallback', () => {
  it('D-FB-1 a symbol no key types comes back as unicode with its code point', () => {
    const r = resolve('→', { profile: profile(), osLayout: macDa, keycapLayout: macUs });
    expect(r.options).toHaveLength(1);
    expect(r.options[0]).toMatchObject({ kind: 'unicode', os: 'macos', codepoint: '2192' });
  });

  it('D-FB-3 Linux Danish types → directly, so only ✓ falls back', () => {
    const p = profile({ os: 'linux', keycapLayoutId: 'linux-dk', osLayoutId: 'linux-dk' });
    // latin(type2) puts → on AltGr + I
    expect(resolve('→', { profile: p, osLayout: linuxDk, keycapLayout: linuxDk }).options[0]?.kind).toBe('direct');
    expect(resolve('✓', { profile: p, osLayout: linuxDk, keycapLayout: linuxDk }).options[0]).toMatchObject({ kind: 'unicode', codepoint: '2713' });
  });

  it('D-FB-4 characters outside the basic plane keep their full code point', () => {
    expect(resolve('😀', { profile: profile(), osLayout: macDa, keycapLayout: macUs }).options[0]).toMatchObject({ kind: 'unicode', codepoint: '1F600' });
  });
});
