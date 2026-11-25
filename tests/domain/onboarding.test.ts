// @vitest-environment node
// The key questions, played out against the real dataset: for each layout, answer
// every question the way that layout would and check we land on it, quickly.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { inferLayoutId } from '../../src/domain/inference';
import { narrow, nextKeyQuestion, pickLayout, startingCandidates } from '../../src/domain/onboarding';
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
});
