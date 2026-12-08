// The keyboard drawn as a treasure map: faded keys, the ones to press outlined,
// a red X on each, and a dashed trail between them in the order to press them.
// It is drawn in SVG so one drawing scales from a phone to a wide screen.
import type { DiagramKey } from '../domain/geometry';
import { keycapModifierLabel } from '../domain/modifiers';
import { keyLabelFor } from '../domain/resolver';
import type { Layout, OS, PhysicalShape } from '../domain/types';

export interface Mark {
  code: string;
  n: number;
}

interface Props {
  keys: readonly DiagramKey[];
  os: OS;
  shape: PhysicalShape;
  layout: Layout | null;
  marks?: readonly Mark[];
  /** Drawn on the last key to press, the way a map names the treasure. */
  symbol?: string;
  /** Keys pressed right now. */
  pressed?: readonly string[];
  /** The key-press questions: everything faint and dashed but these. */
  fog?: { ask: string; landmarks: readonly string[] };
  /** Phone size: no labels, the legend says what the keys are. */
  small?: boolean;
  /** The explorer's chart dressing: paper panel, column ticks, and compass rose. */
  chart?: boolean;
  label: string;
}

const P = 49; // pitch of one key unit, in drawing units
const G = 7; // gap between keys
const NAMED = /^(Shift|Control|Alt|Meta|ContextMenu)/;

// Uneven corners so the outlines look drawn by hand, not by a computer.
function keyPath(x: number, y: number, w: number, h: number): string {
  const [a, b, c, d] = [8, 12, 9, 11];
  return `M${x + a} ${y}H${x + w - b}Q${x + w} ${y} ${x + w} ${y + b}V${y + h - c}Q${x + w} ${y + h} ${x + w - c} ${y + h}H${x + d}Q${x} ${y + h} ${x} ${y + h - d}V${y + a}Q${x} ${y} ${x + a} ${y}Z`;
}

function isoEnterPath(x: number, y: number, w: number, h: number): string {
  const lip = 0.25 * P;
  return `M${x + 8} ${y}H${x + w - 10}Q${x + w} ${y} ${x + w} ${y + 10}V${y + h - 9}Q${x + w} ${y + h} ${x + w - 9} ${y + h}H${x + lip + 9}Q${x + lip} ${y + h} ${x + lip} ${y + h - 9}V${y + P - G}H${x + 8}Q${x} ${y + P - G} ${x} ${y + P - G - 8}V${y + 8}Q${x} ${y} ${x + 8} ${y}Z`;
}

function label(k: DiagramKey, os: OS, shape: PhysicalShape, layout: Layout | null): string {
  if (NAMED.test(k.code)) return keycapModifierLabel(k.code, os, shape);
  if (k.code === 'Space' || !k.position) return '';
  const out = layout ? keyLabelFor(k.code, layout) : (/^(Key|Digit)(.)$/.exec(k.code)?.[2] ?? '');
  return out.length === 1 ? out.toUpperCase() : out;
}

// Where the compass rose sits: under the keyboard's bottom-right corner, with its N
// clear of the paper the keys are on.
function rose(width: number, height: number, small?: boolean) {
  const size = small ? 150 : 120;
  const y = height + 22;
  return { size, x: width - size, y, cx: width - size / 2, cy: y + size / 2 };
}

/** Drawn before the keys: the bearing lines, the paper the keys sit on, and the column numbers. */
function ChartUnder({ width, height, small }: { width: number; height: number; small?: boolean }) {
  const r = rose(width, height, small);
  return (
    <g>
      {!small &&
        Array.from({ length: 16 }, (_, i) => {
          const a = (i * Math.PI) / 8;
          return <line key={i} x1={r.cx} y1={r.cy} x2={r.cx + 2400 * Math.cos(a)} y2={r.cy + 2400 * Math.sin(a)} className="stroke-ink" strokeWidth={0.7} opacity={0.28} />;
        })}
      {/* The keys get their own sheet so the bearing lines never cut through them. */}
      <rect x={-14} y={-14} width={width + 28} height={height + 28} className="fill-legend/85 stroke-ink" strokeWidth={1.5} />
      {!small &&
        Array.from({ length: 15 }, (_, i) => (
          <text key={i} x={i * P + 17} y={-18} fontSize={11} className="fill-faint" fontFamily="Inter, system-ui, sans-serif">
            {i + 1}
          </text>
        ))}
    </g>
  );
}

/** Drawn last, below the keyboard. */
function ChartOver({ width, height, small }: { width: number; height: number; small?: boolean }) {
  const r = rose(width, height, small);
  return (
    <g>
      <g transform={`translate(${r.x} ${r.y}) scale(${r.size / 100})`}>
        <circle cx="50" cy="50" r="34" className="fill-legend stroke-ink" strokeWidth="1.5" />
        <circle cx="50" cy="50" r="30" fill="none" className="stroke-ink" strokeWidth="0.8" />
        <path d="M50 8 L56 44 L92 50 L56 56 L50 92 L44 56 L8 50 L44 44 Z" className="fill-ink" />
        <path d="M50 22 L53 47 L78 50 L53 53 L50 78 L47 53 L22 50 L47 47 Z" className="fill-legend" transform="rotate(45 50 50)" />
        <path d="M50 8 L56 44 L44 44 Z" className="fill-mark" />
        <text x="50" y="6" textAnchor="middle" fontFamily="'IM Fell English', Georgia, serif" fontSize="12" className="fill-ink">
          N
        </text>
      </g>
    </g>
  );
}

export function TreasureMap({ keys, os, shape, layout, marks = [], symbol, pressed = [], fog, small, chart, label: alt }: Props) {
  const width = 15 * P - G;
  const height = 5 * P - G;
  const at = (code: string) => keys.find((k) => k.code === code);
  const marked = new Set(marks.map((m) => m.code));
  const lastCode = marks[marks.length - 1]?.code;
  const centre = (k: DiagramKey) => ({ x: k.x * P + (k.w * P - G) / 2, y: k.y * P + (P - G) / 2 });
  // On a key one or two units wide, the name, the symbol, the X and its number don't
  // all fit in the middle, so the X moves to the right half and the words keep the left.
  const tight = (k: DiagramKey) => !small && k.w < 2;
  const spot = (k: DiagramKey) => (tight(k) ? { x: k.x * P + k.w * P - G - 14, y: k.y * P + (P - G) / 2 } : centre(k));

  const points = marks.map((m) => at(m.code)).filter((k): k is DiagramKey => !!k).map(spot);
  let trail = '';
  points.forEach((b, i) => {
    const a = points[i - 1];
    if (!a) return;
    // Bow each leg upwards a little, like a path drawn around obstacles.
    const bow = Math.min(60, Math.hypot(b.x - a.x, b.y - a.y) * 0.3);
    trail += `${i === 1 ? `M${a.x} ${a.y}` : ''}C${a.x + (b.x - a.x) / 3} ${a.y - bow} ${a.x + ((b.x - a.x) * 2) / 3} ${b.y - bow} ${b.x} ${b.y}`;
  });

  return (
    <figure className="m-0">
      <svg
        viewBox={chart ? `-16 -32 ${width + 32} ${height + (small ? 206 : 176)}` : `-14 -30 ${width + 28} ${height + 44}`}
        className="block h-auto w-full"
        // Lets the compass lines run on across the whole chart; the page frame clips them.
        style={chart && !small ? { overflow: 'visible' } : undefined}
        aria-hidden="true"
      >
        {chart && <ChartUnder width={width} height={height} small={small} />}
        {keys.map((k) => {
          const x = k.x * P;
          const y = k.y * P;
          const w = k.w * P - G;
          const h = k.h * P - G;
          const hot = marked.has(k.code) || fog?.ask === k.code;
          const solid = hot || fog?.landmarks.includes(k.code) || pressed.includes(k.code);
          const faint = fog ? !solid : marks.length > 0 && !solid;
          const text = small ? '' : label(k, os, shape, layout);
          // Classes rather than fill colours, so the night palette can swap them.
          const fill = fog?.ask === k.code ? 'fill-ask' : marked.has(k.code) ? 'fill-hi' : pressed.includes(k.code) ? 'fill-legend' : 'fill-none';
          return (
            <g key={k.id} data-code={k.code} data-state={marked.has(k.code) ? 'mark' : pressed.includes(k.code) ? 'pressed' : 'none'} opacity={faint ? 0.3 : 1}>
              <path
                d={k.isoEnter ? isoEnterPath(x, y, w, h) : keyPath(x, y, w, h)}
                className={`${fill} stroke-ink`}
                strokeWidth={hot ? 3 : 2}
                strokeDasharray={fog && !solid ? '4 5' : undefined}
              />
              {/* Long names only clutter the faded keys, so they show only where they matter. */}
              {text && (text.length === 1 || solid) && (
                <text x={x + 6} y={marked.has(k.code) ? y + 15 : y + h - 7} fontSize={text.length > 2 || marked.has(k.code) ? 12 : 17} className="fill-ink" fontFamily="'IM Fell English', Georgia, serif">
                  {text}
                </text>
              )}
              {symbol && k.code === lastCode && !small && (
                <text
                  x={tight(k) ? x + 6 : x + w - 6}
                  y={tight(k) ? y + h - 5 : y + 17}
                  textAnchor={tight(k) ? 'start' : 'end'}
                  fontSize={tight(k) ? 15 : 16}
                  fontWeight={700}
                  className="fill-mark"
                >
                  {symbol}
                </text>
              )}
              {fog?.ask === k.code && (
                <text x={x + w / 2} y={y + h / 2 + 7} textAnchor="middle" fontSize={22} className="fill-mark" fontFamily="Caveat, cursive" fontWeight={700}>
                  ?
                </text>
              )}
            </g>
          );
        })}
        {trail && (
          // The dashed trail is revealed from the first X to the last through a mask, since
          // animating the dashes themselves would make them crawl instead of being drawn.
          // Keyed on the path so a new symbol draws its trail again.
          <g key={trail}>
            <mask id="trail-reveal" maskUnits="userSpaceOnUse">
              <path d={trail} pathLength={1} className="trail-draw" fill="none" stroke="#fff" strokeWidth={14} strokeLinecap="round" />
            </mask>
            <path d={trail} mask="url(#trail-reveal)" fill="none" className="stroke-mark" strokeWidth={3} strokeDasharray="10 7" strokeLinecap="round" />
          </g>
        )}
        {marks.map((m) => {
          const k = at(m.code);
          if (!k) return null;
          const c = spot(k);
          if (tight(k))
            return (
              <g key={`${m.code}-${m.n}`} className="fill-mark" fontFamily="Caveat, cursive" fontWeight={700}>
                <text x={c.x} y={c.y + 13} textAnchor="middle" fontSize={28}>
                  X
                </text>
                <text x={k.x * P + k.w * P - G - 3} y={k.y * P + 11} textAnchor="end" fontSize={14}>
                  {m.n}
                </text>
              </g>
            );
          return (
            <g key={`${m.code}-${m.n}`} className="fill-mark" fontFamily="Caveat, cursive" fontWeight={700}>
              <text x={c.x} y={c.y + (small ? 16 : 20)} textAnchor="middle" fontSize={small ? 64 : 38}>
                X
              </text>
              <text x={c.x + (small ? 22 : 18)} y={c.y - (small ? 16 : 4)} fontSize={small ? 40 : 20}>
                {m.n}
              </text>
            </g>
          );
        })}
        {fog &&
          (() => {
            const k = at(fog.ask);
            if (!k) return null;
            const c = centre(k);
            // Near the right edge the words would run off the map, so they go on the left.
            const flip = c.x > width - 150;
            return (
              <g fill="none" className="stroke-mark">
                <circle cx={c.x} cy={c.y} r={34} strokeWidth={2.5} strokeDasharray="5 6" />
                {/* A ring of paper round the letters keeps the faint keys from running through them. */}
                <text
                  x={flip ? c.x - 40 : c.x + 40}
                  y={c.y - 30}
                  textAnchor={flip ? 'end' : 'start'}
                  className="fill-mark stroke-paper"
                  strokeWidth={6}
                  strokeLinejoin="round"
                  paintOrder="stroke"
                  fontSize={30}
                  fontFamily="Caveat, cursive"
                  fontWeight={700}
                >
                  this one?
                </text>
              </g>
            );
          })()}
        {chart && <ChartOver width={width} height={height} small={small} />}
      </svg>
      <figcaption className="sr-only">{alt}</figcaption>
    </figure>
  );
}
