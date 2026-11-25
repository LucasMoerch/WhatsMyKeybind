// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { CALIBRATION_STEPS, evaluateCalibration, nextStep, prefilterByLayoutMap } from '../../src/domain/calibration';
import { buildLandmarks } from '../../src/domain/landmarks';
import type { CalibrationObservation } from '../../src/domain/types';
import { layout } from '../helpers';

const layouts = ['macos-da', 'macos-en', 'windows-da', 'windows-en', 'windows-en-extended', 'linux-dk'].map(layout);
const landmarks = buildLandmarks(layouts);
const obs = (stepId: CalibrationObservation['stepId'], code: string, key: string, extra: Partial<CalibrationObservation> = {}) => ({
  stepId,
  code,
  key,
  shiftKey: false,
  skipped: false,
  ...extra,
});

describe('calibration', () => {
  it('has the documented steps', () => {
    expect(CALIBRATION_STEPS.map((s) => s.id)).toEqual(['topLeft', 'leftOfZ', 'rightOfP', 'rightOfL']);
    expect(CALIBRATION_STEPS.find((s) => s.id === 'leftOfZ')?.optional).toBe(true);
  });

  it('D-CAL-1 Danish Mac answers narrow to Apple Danish', () => {
    const r = evaluateCalibration({
      os: 'macos',
      landmarks,
      observations: [obs('topLeft', 'IntlBackslash', '$'), obs('leftOfZ', 'Backquote', '<'), obs('rightOfP', 'BracketLeft', 'å')],
    });
    expect(r.candidates[0]?.id).toBe('macos-da');
    expect(r.candidates.map((c) => c.id)).not.toContain('macos-en');
    expect(r.shape).toBe('iso');
  });

  it('D-CAL-2 skipping the key left of Z means ANSI', () => {
    const r = evaluateCalibration({
      os: 'windows',
      landmarks,
      observations: [obs('topLeft', 'Backquote', '`'), obs('leftOfZ', '', '', { skipped: true }), obs('rightOfP', 'BracketLeft', '[')],
    });
    expect(r.shape).toBe('ansi');
    expect(r.candidates.map((c) => c.id)).toEqual(expect.arrayContaining(['windows-en', 'windows-en-extended']));
    expect(r.candidates.map((c) => c.id)).not.toContain('windows-da');
  });

  it('D-CAL-3 macOS top-left reporting IntlBackslash flags the ISO swap', () => {
    const r = evaluateCalibration({
      os: 'macos',
      landmarks,
      observations: [obs('topLeft', 'IntlBackslash', '$'), obs('leftOfZ', 'Backquote', '<')],
    });
    expect(r.mismatches).toContainEqual({ kind: 'macIsoSwap' });
  });

  it('D-CAL-3 an existing profile shape that disagrees is reported', () => {
    const r = evaluateCalibration({
      os: 'macos',
      landmarks,
      expectedShape: 'iso',
      observations: [obs('topLeft', 'Backquote', '<'), obs('leftOfZ', '', '', { skipped: true })],
    });
    expect(r.mismatches).toContainEqual({ kind: 'shapeConflict', expected: 'iso', observed: 'ansi' });
  });

  it('D-CAL-4 an ANSI board on Apple Danish cannot reach $ and §', () => {
    const r = evaluateCalibration({
      os: 'macos',
      landmarks,
      observations: [obs('topLeft', 'Backquote', '<'), obs('leftOfZ', '', '', { skipped: true }), obs('rightOfP', 'BracketLeft', 'å')],
    });
    expect(r.candidates[0]?.id).toBe('macos-da');
    const m = r.mismatches.find((x) => x.kind === 'unreachableKeys');
    expect(m).toMatchObject({ kind: 'unreachableKeys', layoutId: 'macos-da', codes: ['IntlBackslash'] });
    if (m?.kind === 'unreachableKeys') expect(m.chars).toEqual(expect.arrayContaining(['$', '§']));
  });

  it('D-CAL-5 a Dead key event matches a dead landmark', () => {
    const r = evaluateCalibration({
      os: 'macos',
      landmarks,
      observations: [obs('rightOfP', 'BracketRight', 'Dead')],
    });
    expect(r.candidates.map((c) => c.id)).toContain('macos-da');
    expect(r.candidates.map((c) => c.id)).not.toContain('macos-en');
  });

  it('uses shift layer when shift was held', () => {
    const r = evaluateCalibration({
      os: 'macos',
      landmarks,
      observations: [obs('rightOfP', 'BracketLeft', 'Å', { shiftKey: true })],
    });
    expect(r.candidates.map((c) => c.id)).toEqual(['macos-da']);
  });

  it('nextStep stops early when only one candidate is left after three answers', () => {
    const answered = [obs('topLeft', 'IntlBackslash', '$'), obs('leftOfZ', 'Backquote', '<'), obs('rightOfP', 'BracketLeft', 'å')];
    expect(nextStep([], 5)?.id).toBe('topLeft');
    expect(nextStep(answered.slice(0, 1), 5)?.id).toBe('leftOfZ');
    expect(nextStep(answered, 1)).toBeNull();
    expect(nextStep(answered, 3)?.id).toBe('rightOfL');
  });

  it('D-CAL-6 getLayoutMap pre-filter keeps layouts with at least 90% agreement', () => {
    const da = layout('macos-da');
    const map = new Map<string, string>();
    for (const [code, entry] of Object.entries(da.keys)) {
      if (typeof entry.normal === 'string') map.set(code, entry.normal);
    }
    const ids = prefilterByLayoutMap(map, landmarks, 'macos');
    expect(ids).toContain('macos-da');
    expect(ids).not.toContain('macos-en');
    expect(prefilterByLayoutMap(new Map(), landmarks, 'macos')).toEqual([]);
  });
});
