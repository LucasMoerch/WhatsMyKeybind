// Calibration wizard logic. The UI feeds it observed key events; it narrows the
// candidate OS layouts and spots physical shape problems. See SPEC.md 4.2.
import type {
  CalibrationObservation,
  CalibrationResult,
  CalibrationStep,
  Landmarks,
  Mismatch,
  OS,
  PhysicalShape,
} from './types';

export const CALIBRATION_STEPS: readonly CalibrationStep[] = [
  { id: 'topLeft', position: 'E00', prompt: 'Press the key directly left of the 1 key (top-left of the number row).', optional: false },
  {
    id: 'leftOfZ',
    position: 'B00',
    prompt: 'Press the key between left Shift and the first letter of the bottom row. Skip this if that letter sits right next to Shift.',
    optional: true,
  },
  { id: 'rightOfP', position: 'D11', prompt: 'Press the key right after the last letter of the top letter row (right of P on QWERTY).', optional: false },
  { id: 'rightOfL', position: 'C10', prompt: 'Press the key right after L on the home row.', optional: false },
];

/** Next step to ask, or null when the wizard has enough to decide. */
export function nextStep(observations: CalibrationObservation[], candidateCount: number): CalibrationStep | null {
  const done = new Set(observations.map((o) => o.stepId));
  if (done.size >= 3 && candidateCount === 1) return null;
  return CALIBRATION_STEPS.find((s) => !done.has(s.id)) ?? null;
}

export function matches(value: string, obs: Pick<CalibrationObservation, 'key'>): boolean {
  if (value === '') return false;
  if (obs.key === 'Dead') return value.startsWith('Dead:');
  // Some browsers report the spacing character for a dead key instead of "Dead".
  if (value.startsWith('Dead:')) return value.slice(5) === obs.key;
  return value === obs.key;
}

export function observedShape(observations: CalibrationObservation[], fallback: PhysicalShape): PhysicalShape {
  if (observations.some((o) => !o.skipped && (o.code === 'IntlYen' || o.code === 'IntlRo'))) return 'jis';
  const leftOfZ = observations.find((o) => o.stepId === 'leftOfZ');
  if (!leftOfZ) return fallback;
  return leftOfZ.skipped ? 'ansi' : 'iso';
}

export interface EvaluateInput {
  os: OS;
  landmarks: Landmarks;
  observations: CalibrationObservation[];
  /** Shape the user already chose for the profile, if any. */
  expectedShape?: PhysicalShape;
}

export function evaluateCalibration(input: EvaluateInput): CalibrationResult {
  const { os, landmarks, observations, expectedShape } = input;
  const shape = observedShape(observations, expectedShape ?? 'ansi');
  const mismatches: Mismatch[] = [];

  const topLeft = observations.find((o) => o.stepId === 'topLeft' && !o.skipped);
  if (os === 'macos' && topLeft?.code === 'IntlBackslash') mismatches.push({ kind: 'macIsoSwap' });

  const leftOfZ = observations.find((o) => o.stepId === 'leftOfZ');
  if (expectedShape && leftOfZ && shape !== expectedShape) {
    mismatches.push({ kind: 'shapeConflict', expected: expectedShape, observed: shape });
  }

  const answered = observations.filter((o) => !o.skipped && o.code);
  const candidates: CalibrationResult['candidates'] = [];
  for (const [id, lm] of Object.entries(landmarks.layouts)) {
    if (!id.startsWith(`${os}-`)) continue;
    let score = 0;
    let ok = true;
    for (const obs of answered) {
      const idx = landmarks.codes.indexOf(obs.code);
      const value = idx < 0 ? '' : ((obs.shiftKey ? lm.s : lm.n)[idx] ?? '');
      if (matches(value, obs)) score++;
      else {
        ok = false;
        break;
      }
    }
    if (ok) candidates.push({ id, score });
  }
  candidates.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));

  const top = candidates[0];
  if (shape === 'ansi' && top) {
    const lm = landmarks.layouts[top.id];
    const idx = landmarks.codes.indexOf('IntlBackslash');
    if (lm && idx >= 0) {
      const elsewhere = new Set<string>();
      landmarks.codes.forEach((code, i) => {
        if (code === 'IntlBackslash') return;
        elsewhere.add(lm.n[i] ?? '');
        elsewhere.add(lm.s[i] ?? '');
      });
      const lost = [lm.n[idx], lm.s[idx]].filter((v): v is string => !!v && !v.startsWith('Dead:') && !elsewhere.has(v));
      if (lost.length) mismatches.push({ kind: 'unreachableKeys', layoutId: top.id, codes: ['IntlBackslash'], chars: lost });
    }
  }

  return { shape, candidates, mismatches };
}

/**
 * Chromium-only hint from navigator.keyboard.getLayoutMap(): keep layouts whose
 * unshifted outputs agree on at least 90% of the keys both sides know about.
 */
export function prefilterByLayoutMap(map: ReadonlyMap<string, string>, landmarks: Landmarks, os: OS): string[] {
  if (map.size === 0) return [];
  const out: string[] = [];
  for (const [id, lm] of Object.entries(landmarks.layouts)) {
    if (!id.startsWith(`${os}-`)) continue;
    let compared = 0;
    let agree = 0;
    landmarks.codes.forEach((code, i) => {
      const ours = lm.n[i] ?? '';
      const theirs = map.get(code);
      if (!ours || theirs === undefined || code === 'Space') return;
      compared++;
      const plain = ours.startsWith('Dead:') ? ours.slice(5) : ours;
      if (theirs === plain || theirs.toLowerCase() === plain.toLowerCase()) agree++;
    });
    if (compared >= 10 && agree / compared >= 0.9) out.push(id);
  }
  return out;
}
