// @vitest-environment node
// The key questions, played out against the real dataset: for each layout, answer
// every question the way that layout would and check we land on it, quickly.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { inferLayoutId } from '../../src/domain/inference';
import { prefilterByLayoutMap } from '../../src/domain/calibration';
import { narrow, nextKeyQuestion, pickLayout, progress, startingCandidates, type KeyAnswer } from '../../src/domain/onboarding';
import type { Landmarks, LayoutsIndex, OS } from '../../src/domain/types';

const DATA = join(__dirname, '..', '..', 'public', 'data');
const synced = existsSync(join(DATA, 'landmarks.json'));

function play(landmarks: Landmarks, index: LayoutsIndex, os: OS, truth: string, languages: string[]) {
  const guess = inferLayoutId(os, languages, index);
  let candidates = startingCandidates(landmarks, os);
  const asked: string[] = [];
  const lm = landmarks.layouts[truth];
  if (!lm) throw new Error(`no landmarks for ${truth}`);
  for (let q = nextKeyQuestion(candidates, landmarks, asked, guess); q; q = nextKeyQuestion(candidates, landmarks, asked, guess)) {
    const i = landmarks.codes.indexOf(q.code);
    const raw = (q.shift ? lm.s[i] : lm.n[i]) ?? '';
    asked.push(q.code);
    candidates = narrow(candidates, landmarks, { code: q.code, key: raw.startsWith('Dead:') ? 'Dead' : raw, shiftKey: !!q.shift }) ?? candidates;
  }
  return { picked: pickLayout(candidates, os, languages, guess), presses: asked.length };
}

describe.skipIf(!synced)('first-visit key questions on the real dataset', () => {
  const landmarks = synced ? (JSON.parse(readFileSync(join(DATA, 'landmarks.json'), 'utf8')) as Landmarks) : ({ codes: [], layouts: {} } as Landmarks);
  const index = synced ? (JSON.parse(readFileSync(join(DATA, 'layouts-index.json'), 'utf8')) as LayoutsIndex) : [];

  it.each([
    ['linux', 'linux-dk'],
    ['linux', 'linux-de'],
    ['linux', 'linux-se'],
    ['linux', 'linux-fr'],
    ['linux', 'linux-gb'],
    ['linux', 'linux-us'],
    ['macos', 'macos-da'],
    ['macos', 'macos-en'],
    ['windows', 'windows-de-ch'],
    ['windows', 'windows-en'],
    ['windows', 'windows-en-gb'],
  ] as const)('an English browser on %s %s lands on the right layout in at most 4 presses', (os, truth) => {
    const { picked, presses } = play(landmarks, index, os, truth, ['en-US']);
    expect(picked).toBe(truth);
    expect(presses).toBeLessThanOrEqual(4);
  });

  it('a Danish layout on an English browser takes two presses', () => {
    expect(play(landmarks, index, 'linux', 'linux-dk', ['en-US']).presses).toBe(2);
  });

  // What Chromium 158 on Wayland really returned for a Danish XKB layout. Note the
  // dead acute on Equal comes back as an apostrophe, not as a dead key.
  const CHROMIUM_LINUX_DK: Record<string, string> = {
    KeyK: 'k', KeyG: 'g', Digit2: '2', Digit0: '0', KeyV: 'v', KeyA: 'a', Backquote: '½', KeyL: 'l', IntlBackslash: '<', Quote: 'ø',
    KeyW: 'w', Digit8: '8', KeyM: 'm', KeyH: 'h', Period: '.', Digit7: '7', Digit1: '1', KeyP: 'p', KeyD: 'd', KeyF: 'f', KeyO: 'o',
    KeyQ: 'q', KeyC: 'c', KeyN: 'n', BracketLeft: 'å', KeyZ: 'z', KeyY: 'y', Digit3: '3', Digit6: '6', Digit5: '5', KeyX: 'x',
    Slash: '-', Backslash: "'", Comma: ',', Minus: '+', Digit4: '4', KeyB: 'b', KeyT: 't', Digit9: '9', KeyS: 's', KeyI: 'i',
    KeyU: 'u', Equal: "'", KeyJ: 'j', Semicolon: 'æ', KeyR: 'r', BracketRight: '¨', KeyE: 'e',
  };

  it('Chromium on Linux with a Danish layout and an English browser needs no key presses', () => {
    const mapped = prefilterByLayoutMap(new Map(Object.entries(CHROMIUM_LINUX_DK)), landmarks, 'linux');
    // Norwegian and Swedish differ on only two keys; a loose match used to keep them.
    expect(mapped.every((id) => id.startsWith('linux-dk'))).toBe(true);
    const p = progress({ landmarks, os: 'linux', languages: ['en-US'], guess: 'linux-us', mapped, answers: [] });
    expect(p).toMatchObject({ question: null, pick: 'linux-dk', how: 'map' });
  });

  it('with a layout map, nearly every layout is settled without asking, and never with more than 3 presses', () => {
    const presses: number[] = [];
    for (const [truth, lm] of Object.entries(landmarks.layouts)) {
      const os = truth.split('-')[0] as OS;
      const map = new Map<string, string>();
      landmarks.codes.forEach((code, i) => {
        const v = lm.n[i];
        if (v) map.set(code, v.startsWith('Dead:') ? "'" : v);
      });
      const mapped = prefilterByLayoutMap(map, landmarks, os);
      // A handful of layouts have too little data to match; those get asked from scratch.
      if (!mapped.length) continue;
      expect(mapped).toContain(truth);
      const languages = ['en-US'];
      const guess = inferLayoutId(os, languages, index);
      const answers: KeyAnswer[] = [];
      for (let p = progress({ landmarks, os, languages, guess, mapped, answers }); p.question; p = progress({ landmarks, os, languages, guess, mapped, answers })) {
        const i = landmarks.codes.indexOf(p.question.code);
        const raw = (p.question.shift ? lm.s[i] : lm.n[i]) ?? '';
        answers.push({ code: p.question.code, key: raw.startsWith('Dead:') ? 'Dead' : raw, shiftKey: !!p.question.shift });
      }
      presses.push(answers.length);
    }
    expect(presses.length).toBeGreaterThan(450);
    expect(presses.filter((n) => n === 0).length / presses.length).toBeGreaterThan(0.9);
    expect(Math.max(...presses)).toBeLessThanOrEqual(3);
  });

  it('asks nothing when the layout map and the browser language agree', () => {
    const lm = landmarks.layouts['linux-us'];
    if (!lm) throw new Error('no linux-us');
    const map = new Map(landmarks.codes.map((c, i) => [c, lm.n[i] ?? ''] as const).filter(([, v]) => v));
    const mapped = prefilterByLayoutMap(map, landmarks, 'linux');
    expect(progress({ landmarks, os: 'linux', languages: ['en-US'], guess: 'linux-us', mapped, answers: [] })).toMatchObject({ question: null, pick: 'linux-us' });
  });
});
