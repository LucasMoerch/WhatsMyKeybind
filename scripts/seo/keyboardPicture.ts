// A small drawing of the whole keyboard under each shortcut, so someone who doesn't
// know where Ctrl or PrtScn is can see it. Every key is drawn faintly with its name,
// and only the keys of the shortcut are inked in, numbered in the order to press
// them. Plain SVG written at build time, so it shows without any script and never
// touches the app's JS bundle.
//
// The keys are drawn once per page as an SVG <symbol>, and each picture <use>s it
// and draws only its own marked keys on top. That keeps a page with six shortcuts
// from carrying six copies of a hundred keys.
//
// The page is built with a US keyboard. A few lines of inline script (kbScript)
// move the letters to where the visitor's own layout has them, when the browser can
// tell us (Chromium's layout map, or the layout the app was told earlier this visit).
import type { OS } from '../../src/domain/types';

const P = 49; // one key unit, in drawing units (same as the map on the home page)
const G = 7; // gap between keys

type Board = 'pc' | 'laptop' | 'mac';

interface Key {
  code: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

// Codes whose letter depends on the layout. Their labels carry data-c so the script
// can rewrite them, and a marked key with one of these can move.
const PRINTABLE = /^(Key.|Digit.|Backquote|Minus|Equal|Bracket(Left|Right)|Backslash|Semicolon|Quote|Comma|Period|Slash)$/;

const ROW_E = ['Backquote', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'];
const ROW_D = ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP', 'BracketLeft', 'BracketRight'];
const ROW_C = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'Quote'];
const ROW_B = ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma', 'Period', 'Slash'];

// What a US keyboard prints on the keys that type something.
const US: Record<string, string> = { Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/' };
const usLabel = (code: string) => US[code] ?? code.replace(/^(Key|Digit)/, '');

/** The four letter rows, the same on every board here apart from the names on the edge keys. */
function letterRows(y0: number, names: { back: string; enter: string }): Key[] {
  const keys: Key[] = [];
  const row = (y: number, start: [string, string, number], codes: string[], end: [string, string, number]) => {
    let x = 0;
    for (const [code, label, w] of [start, ...codes.map((c): [string, string, number] => [c, usLabel(c), 1]), end]) {
      keys.push({ code, label, x, y, w, h: 1 });
      x += w;
    }
  };
  // The top row starts with the ` key and has no edge key on the left.
  let x = 0;
  for (const c of ROW_E) keys.push({ code: c, label: usLabel(c), x: x++, y: y0, w: 1, h: 1 });
  keys.push({ code: 'Backspace', label: names.back, x, y: y0, w: 2, h: 1 });
  row(y0 + 1, ['Tab', 'Tab', 1.5], ROW_D, ['Backslash', '\\', 1.5]);
  row(y0 + 2, ['CapsLock', 'Caps Lock', 1.75], ROW_C, ['Enter', names.enter, 2.25]);
  row(y0 + 3, ['ShiftLeft', 'Shift', 2.25], ROW_B, ['ShiftRight', 'Shift', 2.75]);
  return keys;
}

/** A desktop PC keyboard with the arrows, the block above them and the number pad. `laptop` swaps in a laptop's bottom row with Fn. */
function pcKeys(os: OS, laptop: boolean): Key[] {
  const win = os === 'linux' ? 'Super' : 'Win';
  const keys: Key[] = [{ code: 'Escape', label: 'Esc', x: 0, y: 0, w: 1, h: 1 }];
  [2, 6.5, 11].forEach((gx, g) => {
    for (let i = 0; i < 4; i++) keys.push({ code: `F${g * 4 + i + 1}`, label: `F${g * 4 + i + 1}`, x: gx + i, y: 0, w: 1, h: 1 });
  });
  keys.push(...letterRows(1.25, { back: 'Backspace', enter: 'Enter' }));
  const bottom: [string, string, number][] = laptop
    ? [['ControlLeft', 'Ctrl', 1.25], ['Fn', 'Fn', 1.25], ['MetaLeft', win, 1.25], ['AltLeft', 'Alt', 1.25], ['Space', '', 6.25], ['AltRight', 'Alt', 1.25], ['ContextMenu', 'Menu', 1.25], ['ControlRight', 'Ctrl', 1.25]]
    : [['ControlLeft', 'Ctrl', 1.25], ['MetaLeft', win, 1.25], ['AltLeft', 'Alt', 1.25], ['Space', '', 6.25], ['AltRight', 'Alt', 1.25], ['MetaRight', win, 1.25], ['ContextMenu', 'Menu', 1.25], ['ControlRight', 'Ctrl', 1.25]];
  let x = 0;
  for (const [code, label, w] of bottom) {
    keys.push({ code, label, x, y: 5.25, w, h: 1 });
    x += w;
  }
  const nav: [string, string, number, number][] = [
    ['PrintScreen', 'PrtScn', 0, 0],
    ['ScrollLock', 'ScrLk', 1, 0],
    ['Pause', 'Pause', 2, 0],
    ['Insert', 'Ins', 0, 1.25],
    ['Home', 'Home', 1, 1.25],
    ['PageUp', 'PgUp', 2, 1.25],
    ['Delete', 'Del', 0, 2.25],
    ['End', 'End', 1, 2.25],
    ['PageDown', 'PgDn', 2, 2.25],
    ['ArrowUp', '↑', 1, 4.25],
    ['ArrowLeft', '←', 0, 5.25],
    ['ArrowDown', '↓', 1, 5.25],
    ['ArrowRight', '→', 2, 5.25],
  ];
  for (const [code, label, dx, y] of nav) keys.push({ code, label, x: 15.25 + dx, y, w: 1, h: 1 });
  const pad: [string, string, number, number, number?, number?][] = [
    ['NumLock', 'Num', 0, 0],
    ['NumpadDivide', '/', 1, 0],
    ['NumpadMultiply', '*', 2, 0],
    ['NumpadSubtract', '-', 3, 0],
    ['Numpad7', '7', 0, 1],
    ['Numpad8', '8', 1, 1],
    ['Numpad9', '9', 2, 1],
    ['NumpadAdd', '+', 3, 1, 1, 2],
    ['Numpad4', '4', 0, 2],
    ['Numpad5', '5', 1, 2],
    ['Numpad6', '6', 2, 2],
    ['Numpad1', '1', 0, 3],
    ['Numpad2', '2', 1, 3],
    ['Numpad3', '3', 2, 3],
    ['NumpadEnter', 'Enter', 3, 3, 1, 2],
    ['Numpad0', '0', 0, 4, 2],
    ['NumpadDecimal', '.', 2, 4],
  ];
  for (const [code, label, dx, dy, w = 1, h = 1] of pad) keys.push({ code, label, x: 18.5 + dx, y: 1.25 + dy, w, h });
  return keys;
}

/** A MacBook or Magic Keyboard: short top row, fn bottom left, arrows in the bottom row. */
function macKeys(): Key[] {
  const keys: Key[] = [{ code: 'Escape', label: 'Esc', x: 0, y: 0, w: 1.5, h: 0.7 }];
  for (let i = 1; i <= 12; i++) keys.push({ code: `F${i}`, label: `F${i}`, x: 0.5 + i, y: 0, w: 1, h: 0.7 });
  keys.push({ code: 'TouchID', label: '', x: 13.5, y: 0, w: 1.5, h: 0.7 });
  const y0 = 0.85;
  keys.push(...letterRows(y0, { back: 'Delete', enter: 'Return' }));
  const yA = y0 + 4;
  const bottom: [string, string, number][] = [
    ['Fn', 'Fn', 1],
    ['ControlLeft', 'Control', 1],
    ['AltLeft', 'Option', 1],
    ['MetaLeft', 'Command', 1.25],
    ['Space', '', 5.5],
    ['MetaRight', 'Command', 1.25],
    ['AltRight', 'Option', 1],
  ];
  let x = 0;
  for (const [code, label, w] of bottom) {
    keys.push({ code, label, x, y: yA, w, h: 1 });
    x += w;
  }
  keys.push(
    { code: 'ArrowLeft', label: '←', x: 12, y: yA + 0.5, w: 1, h: 0.5 },
    { code: 'ArrowUp', label: '↑', x: 13, y: yA, w: 1, h: 0.5 },
    { code: 'ArrowDown', label: '↓', x: 13, y: yA + 0.5, w: 1, h: 0.5 },
    { code: 'ArrowRight', label: '→', x: 14, y: yA + 0.5, w: 1, h: 0.5 },
  );
  return keys;
}

const boardKeys = (board: Board, os: OS): Key[] => (board === 'mac' ? macKeys() : pcKeys(os, board === 'laptop'));
const boardHeight = (board: Board) => (board === 'mac' ? 5.85 : 6.25);

/** The key a name in shortcuts.ts or fixes.ts stands for. Undefined when the drawing has no such key. */
export function codeFor(name: string): string | undefined {
  if (/^[A-Z]$/.test(name)) return `Key${name}`;
  if (/^[0-9]$/.test(name)) return `Digit${name}`;
  if (/^F([1-9]|1[0-2])$/.test(name)) return name;
  const usCode = Object.entries(US).find(([, v]) => v === name)?.[0];
  if (usCode) return usCode;
  const named: Record<string, string> = {
    Ctrl: 'ControlLeft',
    Control: 'ControlLeft',
    Shift: 'ShiftLeft',
    'Left Shift': 'ShiftLeft',
    'Right Shift': 'ShiftRight',
    Alt: 'AltLeft',
    'Left Alt': 'AltLeft',
    Option: 'AltLeft',
    AltGr: 'AltRight',
    Win: 'MetaLeft',
    Super: 'MetaLeft',
    Meta: 'MetaLeft',
    Cmd: 'MetaLeft',
    Command: 'MetaLeft',
    Fn: 'Fn',
    Esc: 'Escape',
    Tab: 'Tab',
    Space: 'Space',
    Enter: 'Enter',
    Delete: 'Delete',
    Insert: 'Insert',
    PrtScn: 'PrintScreen',
    'Num Lock': 'NumLock',
    '←': 'ArrowLeft',
    '→': 'ArrowRight',
    '↑': 'ArrowUp',
    '↓': 'ArrowDown',
  };
  return named[name];
}

// Uneven corners so the outlines look drawn by hand, like the map on the home page.
// Short keys (the Mac's arrows) get smaller corners so they keep their shape.
function keyPath(x: number, y: number, w: number, h: number): string {
  const s = Math.min(1, h / 36);
  const [a, b, c, d] = [8, 12, 9, 11].map((r) => r1(r * s)) as [number, number, number, number];
  return `M${x + a} ${y}H${x + w - b}Q${x + w} ${y} ${x + w} ${y + b}V${y + h - c}Q${x + w} ${y + h} ${x + w - c} ${y + h}H${x + d}Q${x} ${y + h} ${x} ${y + h - d}V${y + a}Q${x} ${y} ${x + a} ${y}Z`.replace(/\d+\.\d{2,}/g, (m) => String(r1(Number(m))));
}

const box = (k: Key) => ({ x: k.x * P, y: k.y * P, w: k.w * P - G, h: k.h * P - G });
const r1 = (n: number) => Math.round(n * 10) / 10;

/** Largest font size, up to `max`, at which `text` fits across `width`. Rough, but the fonts are narrow enough. */
const fit = (text: string, width: number, max: number) => r1(Math.min(max, width / Math.max(1, text.length * 0.56)));

function symbolFor(board: Board, os: OS, esc: (s: string) => string): string {
  const id = symbolId(board, os);
  const keys = boardKeys(board, os)
    .map((k) => {
      const b = box(k);
      const single = k.label.length === 1;
      const size = single ? 15 : fit(k.label, b.w - 8, 11);
      const text = k.label
        ? `<text x="${r1(b.x + b.w / 2)}" y="${r1(b.y + b.h / 2 + size * 0.36)}" font-size="${size}"${PRINTABLE.test(k.code) ? ` data-c="${k.code}"` : ''}>${esc(k.label)}</text>`
        : '';
      return `<path data-k="${k.code}" data-p="${r1(b.x)} ${r1(b.y)}" d="${keyPath(r1(b.x), r1(b.y), r1(b.w), r1(b.h))}"/>${text}`;
    })
    .join('');
  return `<symbol id="${id}" overflow="visible"><g class="fill-none stroke-ink" stroke-width="1.5" opacity="0.4">${keys.replace(/<text[^>]*>.*?<\/text>/g, '')}</g><g class="fill-faint" text-anchor="middle" font-family="Inter, system-ui, sans-serif">${(keys.match(/<text[^>]*>.*?<\/text>/g) ?? []).join('')}</g></symbol>`;
}

const symbolId = (board: Board, os: OS) => `kb-${board === 'mac' ? 'mac' : `${board}-${os}`}`;

export interface Picturer {
  /** The picture for one way, or '' when the drawing lacks one of its keys (Num Lock on a Mac). */
  figure(way: { keys: string[][] }): string;
  /** The hidden symbols the figures use. Call after every figure() and put it anywhere on the page. */
  defs(): string;
  /** Whether any figure was drawn. */
  used(): boolean;
}

/** One line before the pictures saying whose keyboard they show. The script rewrites it once it knows. */
export const kbNote = (p: Picturer): string =>
  p.used()
    ? `<p data-kb-note class="m-0 max-w-[70ch] text-sm">The keyboards are drawn with US keys. If the letters on yours are in other places, press the key with that letter printed on it.</p>`
    : '';

/**
 * One per page. `os` picks the board: a MacBook for Mac pages, a desktop PC (or a
 * laptop when the shortcut needs Fn) for Windows and Linux.
 */
export function picturer(os: OS, esc: (s: string) => string): Picturer {
  const used = new Set<Board>();
  let drawn = 0;
  return {
    used: () => used.size > 0,
    defs: () =>
      used.size ? `<svg width="0" height="0" class="absolute" aria-hidden="true" focusable="false">${[...used].map((b) => symbolFor(b, os, esc)).join('')}</svg>` : '',
    figure(way) {
      const names = way.keys.flat();
      if (!names.length) return '';
      const codes = names.map(codeFor);
      const board: Board = os === 'macos' ? 'mac' : codes.includes('Fn') ? 'laptop' : 'pc';
      const keys = boardKeys(board, os);
      const found = codes.map((c) => keys.find((k) => k.code === c));
      if (found.some((k) => !k)) return '';
      used.add(board);

      // Each key once, with every step it is pressed at: "1" or "1, 4".
      const marked: { key: Key; name: string; steps: number[] }[] = [];
      names.forEach((name, i) => {
        const key = found[i];
        if (!key) return;
        const seen = marked.find((m) => m.key === key);
        if (seen) seen.steps.push(i + 1);
        else marked.push({ key, name, steps: [i + 1] });
      });

      // Only as much of the board as the shortcut needs: the main block, plus the
      // arrows and the block above them, plus the number pad.
      const right = Math.max(...marked.map((m) => m.key.x + m.key.w));
      const width = board === 'pc' ? (right <= 15 ? 15 : right <= 18.25 ? 18.25 : 22.5) : 15;
      // The F key row only when the shortcut uses it: it adds a fifth to the height of
      // every picture and nobody needs it to find Ctrl.
      const height = boardHeight(board);
      const fRow = marked.some((m) => m.key.y < 0.8);
      const top = fRow ? 0 : (board === 'mac' ? 0.85 : 1.25) * P;
      // Less room above when the F row is left out, or its bottom edge would peek in.
      const pad = fRow ? 22 : 13;
      const vb = `-10 ${r1(top - pad)} ${r1(width * P - G + 26)} ${r1(height * P - G + 8 + pad - top)}`;

      // On a phone the whole board is too small to read, so it zooms in on the part
      // around the marked keys. The CSS for .kbpic does the cropping with these numbers.
      const left = Math.min(...marked.map((m) => m.key.x));
      let c0 = Math.max(0, left - 1.25);
      let c1 = Math.min(width, right + 1.25);
      const min = Math.min(width, 7.5);
      if (c1 - c0 < min) {
        const grow = (min - (c1 - c0)) / 2;
        c0 = Math.max(0, c0 - grow);
        c1 = Math.min(width, c0 + min);
        c0 = Math.max(0, c1 - min);
      }
      // Measured in the viewBox's own units so the CSS can work in percentages of it.
      const vw = width * P - G + 26;
      const crop = { x: (c0 * P) / vw, w: (Math.min(c1 * P - G + 26, vw) - c0 * P) / vw };
      const cutL = c0 > 0;
      const cutR = c1 < width;
      // Keys far apart (Win and PrtScn) would still leave the zoom showing nearly the
      // whole board, so a phone gets one close-up piece per group of keys instead.
      const parts = c1 - c0 > SPLIT_OVER ? pieces(marked.map((m) => m.key), keys, width, top / P) : [];

      const centre = (k: Key) => {
        const b = box(k);
        return { x: r1(b.x + b.w / 2), y: r1(b.y + b.h / 2) };
      };
      const seq = names.map((_, i) => marked.findIndex((m) => m.steps.includes(i + 1)));
      const trail = trailPath(seq.flatMap((i) => (marked[i] ? [centre(marked[i].key)] : [])));

      const keysSvg = marked
        .map(({ key, name, steps }) => {
          const b = box(key);
          // The key is already the left or right one, so the word only crowds it.
          const label = key.code === 'Space' ? 'Space' : name.replace(/^(Left|Right) /, '');
          // Two words go on two lines, like Num Lock is printed on the key itself.
          const lines = label.includes(' ') ? label.split(' ') : [label];
          const longest = lines.reduce((a, l) => (l.length > a.length ? l : a), '');
          const size = Math.max(10, fit(longest, b.w - 6, label.length === 1 ? 19 : 15));
          const lineY = (i: number) => r1(b.h / 2 + size * 0.36 + (i - (lines.length - 1) / 2) * size * 1.05);
          const ch = PRINTABLE.test(key.code) && name.length === 1 ? ` data-ch="${esc(name.toLowerCase())}"` : '';
          // Drawn at 0,0 and moved into place, so the script can move a letter to
          // where the visitor's layout has it by changing only the translate.
          return `<g data-hl${ch} data-cx="${r1(b.w / 2)}" data-cy="${r1(b.h / 2)}" transform="translate(${r1(b.x)} ${r1(b.y)})">
<path d="${keyPath(0, 0, r1(b.w), r1(b.h))}" class="fill-hi stroke-mark" stroke-width="3.5"/>
<text font-size="${size}" text-anchor="middle" class="fill-ink" font-family="'IM Fell English', Georgia, serif">${lines.map((l, i) => `<tspan x="${r1(b.w / 2)}" y="${lineY(i)}">${esc(l)}</tspan>`).join('')}</text>
<text x="${r1(b.w + 3)}" y="${r1(Math.min(6, b.h / 2))}" text-anchor="middle" font-size="24" font-weight="700" font-family="Caveat, cursive" class="kb-n fill-mark stroke-legend">${steps.join(',')}</text>
</g>`;
        })
        .join('');

      // Only the first keyboard on a page is open. Six in a row made the page twice
      // as long, and once someone has seen one they know what the rest look like.
      // <details> opens without any script.
      const fold = (html: string) =>
        drawn++ === 0
          ? html
          : `<details class="group"><summary class="w-fit cursor-pointer list-none font-ui text-sm text-link underline hover:text-mark [&::-webkit-details-marker]:hidden"><span class="group-open:hidden">Show on the keyboard</span><span class="hidden group-open:inline">Hide the keyboard</span></summary><div class="mt-2">${html}</div></details>`;
      const inner = `<use href="#${symbolId(board, os)}"/>${trail ? `<path data-trail data-seq="${JSON.stringify(seq)}" d="${trail}" fill="none" class="stroke-mark" stroke-width="3" stroke-dasharray="9 7" stroke-linecap="round"/>` : ''}${keysSvg}`;
      // Each piece is its own copy of the drawing with a tighter viewBox. data-i says
      // which marked keys it is about, so the script can follow them if a letter moves.
      const piecesHtml = parts.length
        ? `<div class="kb-pieces" aria-hidden="true">${parts
            .map(
              (pc) =>
                `<div class="kb-piece${pc.x0 > 0 ? ' kb-cl' : ''}${pc.x1 < width ? ' kb-cr' : ''}">${parts.length > 1 ? `<p class="kb-where">${pc.where}</p>` : ''}<svg viewBox="${pc.vb}" data-i="${pc.idx.join(',')}" focusable="false">${inner}</svg></div>`,
            )
            .join('')}</div>`
        : '';
      return fold(`<figure class="kbpic${cutL ? ' kb-cl' : ''}${cutR ? ' kb-cr' : ''}${parts.length ? ' kb-split' : ''}" style="--kx:${crop.x.toFixed(3)};--kw:${crop.w.toFixed(3)};max-width:${Math.round((600 * width) / 15)}px">
<div class="kb-v"><svg viewBox="${vb}" aria-hidden="true" focusable="false">${inner}</svg></div>${piecesHtml}
<figcaption class="mt-1 font-ui text-sm">${caption(way.keys, esc)}${board === 'laptop' ? ' On most laptops Fn sits at the bottom left, next to Ctrl.' : ''}</figcaption>
</figure>`);
    },
  };
}

// A phone zoom wider than this many keys is too small to read, so it is split up.
const SPLIT_OVER = 9;
// The most one piece spans before the next key starts a piece of its own.
const PIECE_SPAN = 6.5;
const PIECE_MIN = 5.5;

interface Piece {
  idx: number[];
  x0: number;
  x1: number;
  vb: string;
  where: string;
}

/**
 * Groups the marked keys into close-ups for a phone, each a few keys wide and a few
 * rows tall, in the order they are pressed, with a word on where on the board each
 * sits ("Bottom left"). `keys` are the marked keys in the order of their first step.
 */
export function pieces(keys: Key[], board: Key[], width: number, topRow: number): Piece[] {
  const byX = keys.map((k, i) => ({ k, i })).sort((a, b) => a.k.x - b.k.x);
  const groups: { k: Key; i: number }[][] = [];
  for (const m of byX) {
    const g = groups[groups.length - 1];
    // Measured from left edges, so the long Space bar joins the keys next to it.
    if (g?.[0] && m.k.x - g[0].k.x <= PIECE_SPAN - 1) g.push(m);
    else groups.push([m]);
  }
  return groups
    .map((g) => {
      const ks = g.map((m) => m.k);
      let x0 = Math.min(...ks.map((k) => k.x)) - 1;
      // Space only needs its start to be seen, so a wide key never stretches the piece.
      let x1 = Math.min(Math.max(...ks.map((k) => k.x + k.w)) + 1, x0 + PIECE_SPAN + 2);
      if (x1 - x0 < PIECE_MIN) {
        const grow = (PIECE_MIN - (x1 - x0)) / 2;
        x0 -= grow;
        x1 += grow;
      }
      if (x0 < 0) [x0, x1] = [0, x1 - x0];
      if (x1 > width) [x0, x1] = [Math.max(0, x0 - (x1 - width)), width];
      // One row of context above and below, so a key is seen among its neighbours,
      // snapped to whole keys of the board so none is cut through the middle.
      const top = Math.min(...ks.map((k) => k.y));
      const bottom = Math.max(...ks.map((k) => k.y + k.h));
      const near = board.filter((k) => k.y >= topRow && k.x + k.w > x0 && k.x < x1);
      const y0 = Math.min(top, ...near.filter((k) => k.y + k.h > top - 0.9).map((k) => k.y));
      const y1 = Math.max(bottom, ...near.filter((k) => k.y < bottom + 0.9).map((k) => k.y + k.h));
      const cx = (Math.min(...ks.map((k) => k.x)) + Math.max(...ks.map((k) => k.x + k.w))) / 2;
      // Only say top or bottom for the outer rows, where it is plainly true; a key in
      // the letter rows is just left, right or middle.
      const height = Math.max(...board.map((k) => k.y + k.h));
      const down = ks.every((k) => k.y < topRow + 1) ? 'Top' : ks.every((k) => k.y >= height - 1) ? 'Bottom' : '';
      const across = cx < width * 0.3 ? 'left' : cx > width * 0.7 ? 'right' : 'middle';
      const where = down ? `${down} ${across} of the keyboard` : across === 'middle' ? 'Middle of the keyboard' : `${across === 'left' ? 'Left' : 'Right'} side of the keyboard`;
      // Room above for the step number only when a marked key is in the top row,
      // otherwise the row above would peek in.
      const head = top === y0 ? 18 : 4;
      const vb = `${r1(x0 * P - 4)} ${r1(y0 * P - head)} ${r1((x1 - x0) * P - G + 14)} ${r1((y1 - y0) * P - G + head + 4)}`;
      return { idx: g.map((m) => m.i).sort((a, b) => a - b), x0, x1, vb, where };
    })
    .sort((a, b) => (a.idx[0] ?? 0) - (b.idx[0] ?? 0));
}

/** A dashed route from key to key, bowed upwards a little like the trail on the home page map. Mirrored in kbScript. */
function trailPath(points: { x: number; y: number }[]): string {
  let d = '';
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (!a || !b || (a.x === b.x && a.y === b.y)) continue;
    const bow = Math.min(50, Math.hypot(b.x - a.x, b.y - a.y) * 0.3);
    d += `${d ? '' : `M${a.x} ${a.y}`}C${r1(a.x + (b.x - a.x) / 3)} ${r1(a.y - bow)} ${r1(a.x + ((b.x - a.x) * 2) / 3)} ${r1(b.y - bow)} ${b.x} ${b.y}`;
  }
  return d;
}

/** "Hold Shift and Cmd, press 4. Then press Space." */
function caption(combos: string[][], esc: (s: string) => string): string {
  const and = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : (xs[0] ?? ''));
  return combos
    .map((c, i) => {
      const held = c.slice(0, -1).map(esc);
      const last = esc(c[c.length - 1] ?? '');
      const s = held.length ? `Hold ${and(held)}, then press ${last}` : `Press ${last}`;
      return i === 0 ? `${s}.` : `Let go, then ${s.replace(/^./, (x) => x.toLowerCase())}.`;
    })
    .join(' ');
}

/**
 * Moves the letters to the visitor's own layout. First the layout the app was told
 * this visit (kept in sessionStorage by src/lib/remember.ts), else Chromium's layout
 * map. With neither, the US drawing stays and the note under the heading says so.
 */
export const kbScript = `<script>(function(){if(!document.querySelector('[data-hl]'))return;
function apply(m){var rev={};m.forEach(function(v,k){if(v&&v.length===1&&!(v in rev))rev[v]=k});
document.querySelectorAll('symbol text[data-c]').forEach(function(t){var v=m.get(t.getAttribute('data-c'));if(v&&v.length===1)t.textContent=v.toUpperCase()});
document.querySelectorAll('.kbpic svg').forEach(function(s){var sym=document.querySelector(s.querySelector('use').getAttribute('href'));var pts=[];
s.querySelectorAll('[data-hl]').forEach(function(g){var c=rev[g.getAttribute('data-ch')],k=c&&sym.querySelector('[data-k="'+c+'"]');if(k)g.setAttribute('transform','translate('+k.getAttribute('data-p')+')')});
var hs=s.querySelectorAll('[data-hl]'),pi=s.getAttribute('data-i');if(pi){var v=s.getAttribute('viewBox').split(' ').map(Number);pi.split(',').forEach(function(j){var g=hs[j];if(!g.hasAttribute('data-ch'))return;var t=g.getAttribute('transform').match(/[-\\d.]+/g),l=+t[0],r=l+2*g.getAttribute('data-cx'),u=+t[1]-18,b=+t[1]+2*g.getAttribute('data-cy')+4;if(l<v[0]+4)v[0]=l-30;if(r>v[0]+v[2]-4)v[0]=r-v[2]+30;if(u<v[1]){v[3]+=v[1]-u;v[1]=u}if(b>v[1]+v[3])v[3]=b-v[1]});s.setAttribute('viewBox',v.join(' '))}
var tr=s.querySelector('[data-trail]');if(!tr)return;var seq=JSON.parse(tr.getAttribute('data-seq')),d='';
seq.forEach(function(i){var g=hs[i],p=g.getAttribute('transform').match(/[-\\d.]+/g);pts.push([+p[0]+ +g.getAttribute('data-cx'),+p[1]+ +g.getAttribute('data-cy')])});
for(var i=1;i<pts.length;i++){var a=pts[i-1],b=pts[i];if(a[0]===b[0]&&a[1]===b[1])continue;var w=Math.min(50,Math.hypot(b[0]-a[0],b[1]-a[1])*0.3);d+=(d?'':'M'+a[0]+' '+a[1])+'C'+(a[0]+(b[0]-a[0])/3)+' '+(a[1]-w)+' '+(a[0]+(b[0]-a[0])*2/3)+' '+(b[1]-w)+' '+b[0]+' '+b[1]}
tr.setAttribute('d',d)});
var n=document.querySelector('[data-kb-note]');if(n)n.textContent='The letters are drawn where your keyboard has them.'}
var id;try{id=JSON.parse(sessionStorage.getItem('wmk.keyboard.v1')||'null');id=id&&id.layoutId}catch(e){}
if(id&&/^[\\w-]+$/.test(id)){fetch('/data/layouts/'+id+'.json').then(function(r){return r.json()}).then(function(j){var m=new Map();Object.keys(j.keys).forEach(function(k){var v=j.keys[k].normal;if(typeof v==='string')m.set(k,v)});apply(m)}).catch(function(){})}
else if(navigator.keyboard&&navigator.keyboard.getLayoutMap){navigator.keyboard.getLayoutMap().then(apply).catch(function(){})}})()</script>`;
