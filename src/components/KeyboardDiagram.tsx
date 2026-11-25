import { useMemo } from 'react';
import { boardHeight, boardWidth, buildKeyboard, codeAt, fnHintFor, type BoardConfig, type DiagramKey } from '../domain/geometry';
import { defaultRole, effectiveRole, keycapModifierLabel, roleLabel } from '../domain/modifiers';
import { keyLabelFor } from '../domain/resolver';
import type { KeyboardProfile, Layer, Layout, ModifierCode } from '../domain/types';

export interface DiagramHighlight {
  target?: string;
  modifiers?: string[];
  steps?: { code: string; n: number }[];
  pressed?: string[];
  positions?: string[];
}

interface Props {
  board: BoardConfig;
  onBoardChange?: (b: BoardConfig) => void;
  keycapLayout: Layout | null;
  osLayout: Layout | null;
  profile?: KeyboardProfile | null;
  layer: Layer;
  onLayerChange?: (l: Layer) => void;
  highlight: DiagramHighlight;
  compact?: boolean;
}

const U = 40;
const NAMES: Record<string, string> = {
  Backspace: 'Backspace',
  Tab: 'Tab',
  CapsLock: 'Caps',
  Enter: 'Enter',
  Escape: 'Esc',
  ContextMenu: 'Menu',
  NonConvert: '無変換',
  Convert: '変換',
  KanaMode: 'かな',
  PrintScreen: 'PrtSc',
  ScrollLock: 'ScrLk',
  Pause: 'Pause',
  Insert: 'Ins',
  Home: 'Home',
  PageUp: 'PgUp',
  Delete: 'Del',
  End: 'End',
  PageDown: 'PgDn',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
};
const MODIFIERS = new Set(['ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'MetaLeft', 'MetaRight']);

function display(out: unknown): string {
  if (typeof out === 'string') return out === ' ' ? '' : out;
  if (out && typeof out === 'object' && 'dead' in out) return String((out as { dead: string }).dead);
  return '';
}

type State = 'pressed' | 'target' | 'step' | 'modifier' | 'position' | 'none';

const FILL: Record<State, string> = {
  pressed: 'fill-emerald-300 dark:fill-emerald-700',
  target: 'fill-amber-300 dark:fill-amber-600',
  step: 'fill-violet-200 dark:fill-violet-700',
  modifier: 'fill-sky-200 dark:fill-sky-700',
  position: 'fill-amber-200 dark:fill-amber-700',
  none: 'fill-white dark:fill-slate-800',
};

export function KeyboardDiagram({ board, onBoardChange, keycapLayout, osLayout, profile, layer, onLayerChange, highlight, compact }: Props) {
  const keys = useMemo(() => buildKeyboard(board), [board]);
  const codes = useMemo(() => new Set(keys.map((k) => k.code)), [keys]);
  const keycapOs = keycapLayout?.os ?? board.os;

  // Keys that only exist on the Fn layer of a 60% board are shown on the key you hold Fn with.
  const fnRedirect = (code: string | undefined): { code: string; fn: boolean } | undefined => {
    if (!code) return undefined;
    if (codes.has(code)) return { code, fn: false };
    const hint = fnHintFor(code, board);
    if (hint?.startsWith('Fn + Esc')) return { code: 'Escape', fn: true };
    if (hint?.startsWith('Fn + Backspace')) return { code: 'Backspace', fn: true };
    return undefined;
  };

  const target = fnRedirect(highlight.target);
  const steps = new Map<string, { n: number; fn: boolean }>();
  for (const s of highlight.steps ?? []) {
    const r = fnRedirect(s.code);
    if (r) steps.set(r.code, { n: s.n, fn: r.fn });
  }
  const pressed = new Set(highlight.pressed ?? []);
  const modifiers = new Set(highlight.modifiers ?? []);
  const positions = new Set(highlight.positions ?? []);
  const missingPressed = [...pressed].filter((c) => !codes.has(c));

  const stateOf = (k: DiagramKey): State => {
    if (pressed.has(k.code)) return 'pressed';
    if (target?.code === k.code) return 'target';
    if (steps.has(k.code)) return 'step';
    if (modifiers.has(k.code)) return 'modifier';
    if (k.position && positions.has(k.position)) return 'position';
    return 'none';
  };

  const labels = (k: DiagramKey): { keycap: string; os: string } => {
    if (MODIFIERS.has(k.code)) {
      const keycap = keycapModifierLabel(k.code, keycapOs, board.shape);
      const role = profile ? effectiveRole(profile, k.code as ModifierCode) : defaultRole(board.os, k.code as ModifierCode);
      const os = role ? roleLabel(role, board.os) : '';
      return { keycap, os: os === keycap ? '' : os };
    }
    if (k.position && k.code !== 'Escape') {
      const keycapCode = codeAt(k.position, keycapOs, board.shape) ?? k.code;
      const keycap = k.code === 'Space' ? '' : keyLabelFor(keycapCode, keycapLayout);
      const out = osLayout?.keys[k.code]?.[layer];
      return { keycap, os: display(out) };
    }
    return { keycap: NAMES[k.code] ?? k.code, os: '' };
  };

  const width = boardWidth(board) * U;
  const height = boardHeight(board) * U;
  const altName = board.os === 'macos' ? 'Option' : 'AltGr';

  return (
    <div className="space-y-2">
      {!compact && (
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <fieldset className="flex items-center gap-2">
            <legend className="sr-only">Shape</legend>
            <span aria-hidden="true" className="text-slate-500">
              Shape
            </span>
            {(['ansi', 'iso', 'jis'] as const).map((s) => (
              <label key={s} className="flex items-center gap-1">
                <input type="radio" name="diagram-shape" checked={board.shape === s} onChange={() => onBoardChange?.({ ...board, shape: s })} />
                {s.toUpperCase()}
              </label>
            ))}
          </fieldset>
          <fieldset className="flex items-center gap-2">
            <legend className="sr-only">Diagram size</legend>
            <span aria-hidden="true" className="text-slate-500">
              Size
            </span>
            {(['60', 'tkl'] as const).map((f) => (
              <label key={f} className="flex items-center gap-1">
                <input type="radio" name="diagram-size" checked={board.formFactor === f} onChange={() => onBoardChange?.({ ...board, formFactor: f })} />
                {f === '60' ? '60%' : 'TKL'}
              </label>
            ))}
          </fieldset>
          {onLayerChange && (
            <label className="flex items-center gap-1">
              <span className="text-slate-500">OS output for</span>
              <select
                aria-label="OS output layer"
                className="rounded border border-slate-300 bg-white px-1 py-0.5 dark:border-slate-600 dark:bg-slate-900"
                value={layer}
                onChange={(e) => onLayerChange(e.target.value as Layer)}
              >
                <option value="normal">no modifier</option>
                <option value="shift">Shift</option>
                <option value="alt">{altName}</option>
                <option value="shiftAlt">Shift + {altName}</option>
              </select>
            </label>
          )}
          <span className="flex items-center gap-3 text-xs text-slate-500">
            <span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">A</span> printed
            </span>
            <span>
              <span className="font-semibold text-sky-600 dark:text-sky-400">A</span> what the OS types
            </span>
          </span>
        </div>
      )}
      <svg
        viewBox={`-2 -2 ${width + 4} ${height + 4}`}
        className="w-full select-none"
        role="img"
        aria-label={`${board.shape.toUpperCase()} ${board.formFactor === '60' ? '60%' : 'TKL'} keyboard diagram`}
      >
        {keys.map((k) => {
          const state = stateOf(k);
          const { keycap, os } = labels(k);
          const step = steps.get(k.code);
          const fn = (target?.code === k.code && target.fn) || step?.fn;
          const x = k.x * U;
          const y = k.y * U;
          const w = k.w * U;
          const h = k.h * U;
          const shapeEl = k.isoEnter ? (
            <path
              d={`M${x + 2} ${y + 2} h${w - 4} v${h - 4} h${-(w - 4 - 0.25 * U)} v${-(U - 2)} h${-0.25 * U} z`}
              className={`${FILL[state]} stroke-slate-400 dark:stroke-slate-500`}
            />
          ) : (
            <rect x={x + 2} y={y + 2} width={w - 4} height={h - 4} rx={5} className={`${FILL[state]} stroke-slate-400 dark:stroke-slate-500`} />
          );
          const small = keycap.length > 3;
          return (
            <g key={k.id} data-code={k.code} data-state={state}>
              {shapeEl}
              <text
                data-label="keycap"
                x={x + 7}
                y={y + (small ? 16 : 18)}
                className="fill-slate-800 dark:fill-slate-100"
                fontSize={small ? 9 : 14}
                fontWeight={600}
              >
                {keycap}
              </text>
              {os && (
                <text
                  data-label="os"
                  x={x + w - 7}
                  y={y + h - 8}
                  textAnchor="end"
                  className="fill-sky-600 dark:fill-sky-400"
                  fontSize={os.length > 3 ? 8 : 13}
                >
                  {os}
                </text>
              )}
              {step && (
                <>
                  <circle cx={x + w - 9} cy={y + 10} r={8} className="fill-violet-600" />
                  <text data-step="" x={x + w - 9} y={y + 14} textAnchor="middle" fontSize={11} fontWeight={700} className="fill-white">
                    {step.n}
                  </text>
                </>
              )}
              {fn && (
                <text x={x + 6} y={y + h - 7} fontSize={9} fontWeight={700} className="fill-rose-600">
                  Fn
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {missingPressed.length > 0 && (
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Pressed {missingPressed.join(', ')}, which is not on this diagram (on a 60% board it comes from the Fn layer).
        </p>
      )}
    </div>
  );
}
