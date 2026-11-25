import { useMemo } from 'react';
import { boardHeight, boardWidth, buildKeyboard, codeAt, fnHintFor, type BoardConfig, type DiagramKey } from '../domain/geometry';
import { defaultRole, effectiveRole, keycapModifierLabel, roleLabel } from '../domain/modifiers';
import { keyLabelFor } from '../domain/resolver';
import type { KeyboardProfile, Layer, Layout, ModifierCode } from '../domain/types';
import { Segmented } from './ui';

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

const U = 44;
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
      const os = display(osLayout?.keys[k.code]?.[layer]);
      // Only show what the OS types when it differs from the legend: the mismatches are the point.
      const same = os.toLowerCase() === keycap.toLowerCase();
      return { keycap, os: same ? '' : os };
    }
    return { keycap: NAMES[k.code] ?? k.code, os: '' };
  };

  const width = boardWidth(board) * U;
  const height = boardHeight(board) * U;
  const altName = board.os === 'macos' ? 'Option' : 'AltGr';

  return (
    <div className="space-y-3">
      {!compact && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Segmented
            label="Shape"
            value={board.shape}
            onChange={(shape) => onBoardChange?.({ ...board, shape })}
            options={[
              { value: 'ansi', label: 'ANSI' },
              { value: 'iso', label: 'ISO' },
              { value: 'jis', label: 'JIS' },
            ]}
          />
          <Segmented
            label="Diagram size"
            value={board.formFactor}
            onChange={(formFactor) => onBoardChange?.({ ...board, formFactor })}
            options={[
              { value: '60', label: '60%' },
              { value: 'tkl', label: 'TKL' },
            ]}
          />
          {onLayerChange && (
            <Segmented
              label="OS output layer"
              value={layer === 'caps' ? 'normal' : layer}
              onChange={onLayerChange}
              options={[
                { value: 'normal', label: 'Base' },
                { value: 'shift', label: 'Shift' },
                { value: 'alt', label: altName },
                { value: 'shiftAlt', label: `Shift ${altName}` },
              ]}
            />
          )}
          <span className="ml-auto flex items-center gap-3 text-xs text-ink-2">
            <span>
              <b className="text-ink">A</b> printed on the key
            </span>
            <span>
              <b className="text-os">A</b> what the OS types
            </span>
          </span>
        </div>
      )}
      <div className="-mx-1 overflow-x-auto px-1">
      <svg viewBox={`-4 -4 ${width + 8} ${height + 8}`} className="w-full min-w-[620px] lg:min-w-0 select-none" role="img" aria-label={`${board.shape.toUpperCase()} ${board.formFactor === '60' ? '60%' : 'TKL'} keyboard diagram`}>
        {keys.map((k) => {
          const state = stateOf(k);
          const { keycap, os } = labels(k);
          const step = steps.get(k.code);
          const fn = (target?.code === k.code && target.fn) || step?.fn;
          const x = k.x * U;
          const y = k.y * U;
          const w = k.w * U;
          const h = k.h * U;
          const g = 2; // gap between keys
          const side = k.isoEnter ? (
            <path className="k-side" strokeWidth={1} d={`M${x + g} ${y + g} h${w - 2 * g} v${h - 2 * g} h${-(w - 2 * g - 0.25 * U)} v${-(U - g)} h${-0.25 * U} z`} />
          ) : (
            <rect className="k-side" strokeWidth={1} x={x + g} y={y + g} width={w - 2 * g} height={h - 2 * g} rx={7} />
          );
          const top = k.isoEnter ? (
            <path className="k-top" d={`M${x + 6} ${y + 4} h${w - 12} v${h - 15} h${-(w - 12 - 0.25 * U)} v${-(U - 4)} h${-0.25 * U} z`} />
          ) : (
            <rect className="k-top" x={x + 6} y={y + 4} width={w - 12} height={h - 15} rx={5} />
          );
          const small = keycap.length > 3;
          return (
            <g key={k.id} data-code={k.code} data-state={state}>
              {side}
              {top}
              <text data-label="keycap" x={x + 10} y={y + (small ? 16 : 19)} className="k-ink" fontSize={small ? 8.5 : 13} fontWeight={700}>
                {keycap}
              </text>
              {os && (
                <text data-label="os" x={x + w - 10} y={y + h - 16} textAnchor="end" className="k-os" fontSize={os.length > 3 ? 8 : 12} fontWeight={600}>
                  {os}
                </text>
              )}
              {step && (
                <>
                  <circle cx={x + w - 9} cy={y + 9} r={8} fill="var(--step)" />
                  <text data-step="" x={x + w - 9} y={y + 13} textAnchor="middle" fontSize={11} fontWeight={800} fill="white">
                    {step.n}
                  </text>
                </>
              )}
              {fn && (
                <text x={x + 9} y={y + h - 15} fontSize={9} fontWeight={800} fill="var(--accent)">
                  Fn
                </text>
              )}
            </g>
          );
        })}
      </svg>
      </div>
      {missingPressed.length > 0 && <p className="text-sm text-ink-2">Pressed {missingPressed.join(', ')}, which is not on this diagram (on a 60% board it comes from the Fn layer).</p>}
    </div>
  );
}
