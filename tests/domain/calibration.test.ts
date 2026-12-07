// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { matches, prefilterByLayoutMap } from '../../src/domain/calibration';
import { buildLandmarks } from '../../src/domain/landmarks';
import { layout } from '../helpers';

const layouts = ['macos-da', 'macos-en', 'windows-da', 'windows-en', 'windows-en-extended', 'linux-dk'].map(layout);
const landmarks = buildLandmarks(layouts);

describe('matching browser key reports', () => {
  it('D-CAL-5 a Dead key event matches a dead landmark, and the spacing form does too', () => {
    expect(matches('Dead:¨', { key: 'Dead' })).toBe(true);
    expect(matches('Dead:¨', { key: '¨' })).toBe(true);
    expect(matches('å', { key: 'Dead' })).toBe(false);
    expect(matches('', { key: '' })).toBe(false);
  });

  it('D-CAL-6 getLayoutMap pre-filter keeps only the layouts that disagree least', () => {
    const da = layout('macos-da');
    const map = new Map<string, string>();
    for (const [code, entry] of Object.entries(da.keys)) {
      if (typeof entry.normal === 'string') map.set(code, entry.normal);
    }
    const ids = prefilterByLayoutMap(map, landmarks, 'macos');
    expect(ids).toContain('macos-da');
    expect(ids).not.toContain('macos-en');
    expect(prefilterByLayoutMap(new Map(), landmarks, 'macos')).toEqual([]);
    // Two keys off is not one of ours (Norwegian swaps æ and ø): better to ask than guess.
    const swapped = new Map(map).set('Semicolon', 'ø').set('Quote', 'æ');
    expect(prefilterByLayoutMap(swapped, landmarks, 'macos')).toEqual([]);
  });
});
