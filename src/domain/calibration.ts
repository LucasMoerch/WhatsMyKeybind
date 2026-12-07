// Matching what the browser tells us against the layouts we know.
import type { Landmarks, OS } from './types';

/** Does a landmark value match the key the browser reported? */
export function matches(value: string, obs: { key: string }): boolean {
  if (value === '') return false;
  if (obs.key === 'Dead') return value.startsWith('Dead:');
  // Some browsers report the spacing character for a dead key instead of "Dead".
  if (value.startsWith('Dead:')) return value.slice(5) === obs.key;
  return value === obs.key;
}

/**
 * Layouts of `os` that best explain Chromium's navigator.keyboard.getLayoutMap(),
 * which reports the unshifted layer of the active layout. Empty when the map is
 * missing, or matches nothing we know well enough to trust.
 *
 * A percentage threshold is not enough here: Danish, Norwegian and Swedish agree on
 * all but two keys, so a 90% rule kept all three. Instead we keep only the layouts
 * with the fewest disagreements.
 */
export function prefilterByLayoutMap(map: ReadonlyMap<string, string>, landmarks: Landmarks, os: OS): string[] {
  // Headless Chromium hands back an empty map, and a few keys prove nothing.
  if (map.size < 20) return [];
  const scored: [string, number][] = [];
  for (const [id, lm] of Object.entries(landmarks.layouts)) {
    if (!id.startsWith(`${os}-`)) continue;
    let compared = 0;
    let wrong = 0;
    landmarks.codes.forEach((code, i) => {
      const ours = lm.n[i] ?? '';
      const theirs = map.get(code);
      // Chromium reports dead keys inconsistently (Linux Danish dead acute comes back
      // as an apostrophe), so they neither confirm nor rule out a layout.
      if (!ours || theirs === undefined || code === 'Space' || ours.startsWith('Dead:')) return;
      compared++;
      if (theirs.toLowerCase() !== ours.toLowerCase()) wrong++;
    });
    if (compared >= 20) scored.push([id, wrong]);
  }
  const best = Math.min(...scored.map(([, w]) => w));
  // One odd key is browser noise; more means the active layout is one we don't have.
  return best > 1 ? [] : scored.filter(([, w]) => w === best).map(([id]) => id);
}
