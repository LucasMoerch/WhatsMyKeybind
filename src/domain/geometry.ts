// Physical keyboard model. Positions are ISO 9995 grid ids (the same grid CLDR uses),
// codes are what KeyboardEvent.code reports. See SPEC.md section 2.
import type { FormFactor, KeyCode, OS, PhysicalShape, Position } from './types';

export interface BoardConfig {
  os: OS;
  shape: PhysicalShape;
  formFactor: FormFactor;
  /**
   * An ISO board with a one-row Enter, common on laptops: the key that sits left of
   * the tall Enter moves up, between Backspace and Enter. Same keys, different spot.
   */
  wideEnter?: boolean;
}

export interface DiagramKey {
  /** Unique within one board. */
  id: string;
  position: Position | null;
  code: KeyCode;
  x: number;
  y: number;
  w: number;
  h: number;
  isoEnter?: boolean;
}

const DIGITS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0'];
const ROW_D = ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP', 'BracketLeft', 'BracketRight'];
const ROW_C = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'Quote'];
const ROW_B = ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma', 'Period', 'Slash'];

const pad = (n: number) => String(n).padStart(2, '0');

/** Default code for each ISO position, before any OS override. */
export const POSITION_CODES: Readonly<Record<Position, KeyCode>> = (() => {
  const map: Record<Position, KeyCode> = { E00: 'Backquote', E11: 'Minus', E12: 'Equal', E13: 'IntlYen' };
  DIGITS.forEach((c, i) => (map[`E${pad(i + 1)}`] = c));
  ROW_D.forEach((c, i) => (map[`D${pad(i + 1)}`] = c));
  map.D13 = 'Backslash';
  ROW_C.forEach((c, i) => (map[`C${pad(i + 1)}`] = c));
  map.C12 = 'Backslash';
  map.B00 = 'IntlBackslash';
  ROW_B.forEach((c, i) => (map[`B${pad(i + 1)}`] = c));
  map.B11 = 'IntlRo';
  map.A03 = 'Space';
  return map;
})();

/** The 48 printable main-block codes, in a fixed order used by landmarks.json. */
export const PRINTABLE_CODES: readonly KeyCode[] = [
  'Backquote',
  ...DIGITS,
  'Minus',
  'Equal',
  'IntlYen',
  ...ROW_D,
  'Backslash',
  ...ROW_C,
  'IntlBackslash',
  ...ROW_B,
  'IntlRo',
  'Space',
];

export function codeAt(position: Position, os: OS, shape: PhysicalShape): KeyCode | undefined {
  // macOS swaps virtual keycodes 10 and 50 on ISO hardware, so browsers report the
  // top-left key as IntlBackslash and the key left of Z as Backquote.
  if (os === 'macos' && (shape === 'iso' || shape === 'abnt')) {
    if (position === 'E00') return 'IntlBackslash';
    if (position === 'B00') return 'Backquote';
  }
  return POSITION_CODES[position];
}

type KeySpec = [code: KeyCode | null, position: Position | null, w: number];

function mainBlock(shape: PhysicalShape, wideEnter = false): { row: KeySpec[]; extra?: 'isoEnter' }[] {
  const e: KeySpec[] = [['', 'E00', 1]];
  for (let i = 1; i <= 12; i++) e.push(['', `E${pad(i)}`, 1]);
  if (shape === 'jis') e.push(['', 'E13', 1], ['Backspace', null, 1]);
  else e.push(['Backspace', null, 2]);

  const d: KeySpec[] = [['Tab', null, 1.5]];
  for (let i = 1; i <= 12; i++) d.push(['', `D${pad(i)}`, 1]);
  const oneRowEnter = shape === 'ansi' || (shape === 'iso' && wideEnter);
  const isoLike = shape === 'iso' || shape === 'abnt';
  if (shape === 'ansi') d.push(['', 'D13', 1.5]);
  // Its code is the same as at C12, so the position name only decides where it is drawn.
  else if (oneRowEnter) d.push(['', 'C12', 1.5]);
  // ISO and JIS draw the tall Enter separately, starting on this row

  const c: KeySpec[] = [['CapsLock', null, 1.75]];
  for (let i = 1; i <= 11; i++) c.push(['', `C${pad(i)}`, 1]);
  if (oneRowEnter) c.push(['Enter', null, 2.25]);
  else c.push(['', 'C12', 1]);

  const b: KeySpec[] = [];
  if (isoLike) b.push(['ShiftLeft', null, 1.25], ['', 'B00', 1]);
  else b.push(['ShiftLeft', null, 2.25]);
  for (let i = 1; i <= 10; i++) b.push(['', `B${pad(i)}`, 1]);
  if (shape === 'jis' || shape === 'abnt') b.push(['', 'B11', 1], ['ShiftRight', null, 1.75]);
  else b.push(['ShiftRight', null, 2.75]);

  const a: KeySpec[] =
    shape === 'jis'
      ? [
          ['ControlLeft', null, 1.25],
          ['MetaLeft', null, 1.25],
          ['AltLeft', null, 1.25],
          ['NonConvert', null, 1],
          ['', 'A03', 4.75],
          ['Convert', null, 1],
          ['KanaMode', null, 1],
          ['AltRight', null, 1.25],
          ['ContextMenu', null, 1],
          ['ControlRight', null, 1.25],
        ]
      : [
          ['ControlLeft', null, 1.25],
          ['MetaLeft', null, 1.25],
          ['AltLeft', null, 1.25],
          ['', 'A03', 6.25],
          ['AltRight', null, 1.25],
          ['MetaRight', null, 1.25],
          ['ContextMenu', null, 1.25],
          ['ControlRight', null, 1.25],
        ];
  return [{ row: e }, { row: d, extra: oneRowEnter ? undefined : 'isoEnter' }, { row: c }, { row: b }, { row: a }];
}

export function buildKeyboard(cfg: BoardConfig): DiagramKey[] {
  const keys: DiagramKey[] = [];
  const tkl = cfg.formFactor === 'tkl';
  const top = tkl ? 1.25 : 0;

  if (tkl) {
    keys.push({ id: 'Escape', position: null, code: 'Escape', x: 0, y: 0, w: 1, h: 1 });
    const groups = [2, 6.5, 11];
    for (let g = 0; g < 3; g++) {
      for (let i = 0; i < 4; i++) {
        const n = g * 4 + i + 1;
        keys.push({ id: `F${n}`, position: null, code: `F${n}`, x: (groups[g] ?? 0) + i, y: 0, w: 1, h: 1 });
      }
    }
  }

  mainBlock(cfg.shape, cfg.wideEnter).forEach(({ row, extra }, r) => {
    let x = 0;
    const y = top + r;
    for (const [fixed, position, w] of row) {
      let code = fixed || (position ? codeAt(position, cfg.os, cfg.shape) : undefined) || '';
      // On 60% boards the top-left key is Escape; its usual code moves to the Fn layer.
      if (!tkl && position === 'E00') code = 'Escape';
      keys.push({ id: position ?? code, position, code, x, y, w, h: 1 });
      x += w;
    }
    if (extra === 'isoEnter') keys.push({ id: 'Enter', position: null, code: 'Enter', x, y, w: 1.5, h: 2, isoEnter: true });
  });

  if (tkl) {
    const nx = 15.25;
    const nav: [string, number, number][] = [
      ['PrintScreen', 0, 0],
      ['ScrollLock', 1, 0],
      ['Pause', 2, 0],
      ['Insert', 0, 1.25],
      ['Home', 1, 1.25],
      ['PageUp', 2, 1.25],
      ['Delete', 0, 2.25],
      ['End', 1, 2.25],
      ['PageDown', 2, 2.25],
      ['ArrowUp', 1, 4.25],
      ['ArrowLeft', 0, 5.25],
      ['ArrowDown', 1, 5.25],
      ['ArrowRight', 2, 5.25],
    ];
    for (const [code, dx, y] of nav) keys.push({ id: code, position: null, code, x: nx + dx, y, w: 1, h: 1 });
  }
  return keys;
}

export function boardWidth(cfg: BoardConfig): number {
  return cfg.formFactor === 'tkl' ? 18.25 : 15;
}

export function boardHeight(cfg: BoardConfig): number {
  return cfg.formFactor === 'tkl' ? 6.25 : 5;
}

const codeCache = new Map<string, Set<KeyCode>>();

/** Codes the board can produce without an Fn layer. */
export function physicalCodes(cfg: BoardConfig): Set<KeyCode> {
  const k = `${cfg.os}|${cfg.shape}|${cfg.formFactor}`;
  let set = codeCache.get(k);
  if (!set) {
    set = new Set(buildKeyboard(cfg).map((key) => key.code));
    codeCache.set(k, set);
  }
  return set;
}

const NAV_CODES = new Set(['PrintScreen', 'ScrollLock', 'Pause', 'Insert', 'Home', 'PageUp', 'End', 'PageDown', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

/**
 * For 60% boards, a hint for reaching a TKL key through the Fn layer.
 * Null when the key is on the board already or when no Fn layer would have it.
 */
export function fnHintFor(code: KeyCode, cfg: BoardConfig): string | null {
  if (cfg.formFactor !== '60') return null;
  if (physicalCodes(cfg).has(code)) return null;
  if (!physicalCodes({ ...cfg, formFactor: 'tkl' }).has(code)) return null;
  if (code === codeAt('E00', cfg.os, cfg.shape)) return 'Fn + Esc (varies by board)';
  if (code === 'Delete') return 'Fn + Backspace (varies by board)';
  const f = /^F(\d+)$/.exec(code);
  if (f) {
    const n = Number(f[1]);
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '='];
    return `Fn + ${keys[n - 1] ?? '?'} (varies by board)`;
  }
  if (NAV_CODES.has(code)) return "On your board's Fn layer";
  return null;
}

/** XKB key names to DOM codes, for the printable keys we care about. */
export const XKB_KEY_CODES: Readonly<Record<string, KeyCode>> = (() => {
  const map: Record<string, KeyCode> = { TLDE: 'Backquote', BKSL: 'Backslash', AC12: 'Backslash', LSGT: 'IntlBackslash', SPCE: 'Space', AE13: 'IntlYen', AB11: 'IntlRo' };
  for (let i = 1; i <= 12; i++) {
    const e = POSITION_CODES[`E${pad(i)}`];
    const d = POSITION_CODES[`D${pad(i)}`];
    if (e) map[`AE${pad(i)}`] = e;
    if (d) map[`AD${pad(i)}`] = d;
  }
  for (let i = 1; i <= 11; i++) {
    const c = POSITION_CODES[`C${pad(i)}`];
    if (c) map[`AC${pad(i)}`] = c;
  }
  for (let i = 1; i <= 10; i++) {
    const b = POSITION_CODES[`B${pad(i)}`];
    if (b) map[`AB${pad(i)}`] = b;
  }
  return map;
})();
