// Compact per-layout view of the printable keys, used by calibration so the
// wizard does not have to download every layout file. See SPEC.md 3.5.
import { PRINTABLE_CODES } from './geometry';
import type { KeyOutput, Landmarks, Layout } from './types';

export function landmarkValue(out: KeyOutput | undefined): string {
  if (out === undefined) return '';
  return typeof out === 'string' ? out : `Dead:${out.dead}`;
}

export function buildLandmarks(layouts: Layout[]): Landmarks {
  const codes = [...PRINTABLE_CODES];
  const result: Landmarks = { codes, layouts: {} };
  for (const l of layouts) {
    result.layouts[l.id] = {
      n: codes.map((c) => landmarkValue(l.keys[c]?.normal)),
      s: codes.map((c) => landmarkValue(l.keys[c]?.shift)),
    };
  }
  return result;
}
