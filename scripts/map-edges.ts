// Draws the burnt edge of the map as mask images in public/map-edge/. Run it again
// only to change the look; the SVGs it writes are committed. Each side gets three
// strips that tile along the page:
//   paper   where the paper still is (the ragged outer edge, sharp)
//   char    the blackened rim just inside it (lightly blurred)
//   scorch  the brown heat mark fading in further (very blurred)
// The random numbers come from a fixed seed so a rerun draws the same edge.
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

type Side = 'left' | 'right' | 'top' | 'bottom';

// Mulberry32: tiny and good enough for wobbly lines.
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The tiles differ in length so the repeats never line up into an obvious pattern.
const LENGTH: Record<Side, number> = { left: 331, right: 347, top: 353, bottom: 359 };

interface Strip {
  depth: number;
  /** How far in from the outside the ragged line wanders, smallest and largest. */
  lo: number;
  hi: number;
  /** Distance between wobbles along the edge. */
  step: [number, number];
  /** Blur in px, 0 for a sharp edge. */
  blur: number;
  /** true: fill the inside (the paper). false: fill the outside band (char, scorch). */
  inside: boolean;
  seed: number;
}

const STRIPS: Record<string, Strip> = {
  paper: { depth: 18, lo: 0, hi: 16, step: [14, 40], blur: 0, inside: true, seed: 21 },
  char: { depth: 40, lo: 14, hi: 30, step: [10, 30], blur: 3, inside: false, seed: 60 },
  scorch: { depth: 80, lo: 24, hi: 62, step: [20, 50], blur: 10, inside: false, seed: 50 },
};

const n = (v: number) => String(Math.round(v * 10) / 10);

function tile(s: Strip, side: Side, seed: number): string {
  const rand = rng(seed);
  const length = LENGTH[side];
  const mid = (s.lo + s.hi) / 2;
  // Same depth at both ends so one tile runs straight into the next. The line also
  // runs on a little past each end so the blur doesn't fade out at the seams.
  const pad = s.blur * 3;
  const pts: [number, number][] = [[-pad, mid], [0, mid]];
  for (let t = s.step[0] + rand() * (s.step[1] - s.step[0]); t < length - s.step[0] / 2; t += s.step[0] + rand() * (s.step[1] - s.step[0])) {
    pts.push([t, s.lo + rand() * (s.hi - s.lo)]);
  }
  pts.push([length, mid], [length + pad, mid]);

  // Along the strip (t) and in from the outside (d), turned into x and y for this side.
  const xy = (t: number, d: number): [number, number] =>
    side === 'left' ? [d, t] : side === 'right' ? [s.depth - d, t] : side === 'top' ? [t, d] : [t, s.depth - d];

  // Rounded bites: curve through each point towards the midpoint of the next.
  const p = pts.map(([t, d]) => xy(t, d));
  let path = '';
  p.forEach(([x, y], i) => {
    const next = p[i + 1];
    if (i === 0) path += `M${n(x)} ${n(y)}`;
    else if (!next) path += `L${n(x)} ${n(y)}`;
    else path += `Q${n(x)} ${n(y)} ${n((x + next[0]) / 2)} ${n((y + next[1]) / 2)}`;
  });
  // Close the shape on the inner side for paper, the outer side for the bands.
  const far = s.inside ? s.depth : 0;
  for (const [x, y] of [xy(length + pad, far), xy(-pad, far)]) path += `L${n(x)} ${n(y)}`;
  path += 'Z';

  const [w, h] = side === 'left' || side === 'right' ? [s.depth, length] : [length, s.depth];
  const filter = s.blur
    ? `<filter id="b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${s.blur}"/></filter>`
    : '';
  // preserveAspectRatio none lets the CSS squeeze a strip narrower on phones.
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">${filter}<path d="${path}"${s.blur ? ' filter="url(#b)"' : ''}/></svg>\n`;
}

const out = resolve(import.meta.dirname, '../public/map-edge');
mkdirSync(out, { recursive: true });
const sides: Side[] = ['left', 'right', 'top', 'bottom'];
for (const [name, strip] of Object.entries(STRIPS)) {
  sides.forEach((side, i) => writeFileSync(resolve(out, `${name}-${side}.svg`), tile(strip, side, strip.seed + i)));
}
console.log(`Wrote ${Object.keys(STRIPS).length * sides.length} edge strips to ${out}`);
