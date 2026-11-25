// A deliberately small reader for xkeyboard-config symbols files. It understands
// includes, key definitions and the level3 switch, which is all we need to know
// what each printable key types. It is not a full XKB compiler.
import { XKB_KEY_CODES } from '../../src/domain/geometry';
import type { KeyEntry, Layout } from '../../src/domain/types';
import { sortKeys } from './cldr';
import { codePoints, decodeXml, isUnprintable, slug } from './text';

export type KeysymTable = Map<string, string>;

export function parseKeysymHeader(text: string): KeysymTable {
  const table: KeysymTable = new Map();
  const re = /#define XKB_KEY_(\w+)\s+0x([0-9a-fA-F]+)(?:\s*\/\*\s*\(?U\+([0-9A-Fa-f]+))?/g;
  for (const m of text.matchAll(re)) {
    const name = m[1];
    const value = parseInt(m[2] ?? '0', 16);
    if (!name || table.has(name)) continue;
    let cp: number | null = null;
    if (m[3]) cp = parseInt(m[3], 16);
    else if ((value >= 0x20 && value <= 0x7e) || (value >= 0xa0 && value <= 0xff)) cp = value;
    else if (value >= 0x01000100 && value <= 0x0110ffff) cp = value - 0x01000000;
    if (cp !== null) table.set(name, String.fromCodePoint(cp));
  }
  return table;
}

/** Dead keysyms: spacing character we show, and the combining mark used to compose. */
export const DEAD_KEYSYMS: Readonly<Record<string, { spacing: string; combining: string }>> = {
  dead_grave: { spacing: '`', combining: '̀' },
  dead_acute: { spacing: '´', combining: '́' },
  dead_circumflex: { spacing: '^', combining: '̂' },
  dead_tilde: { spacing: '~', combining: '̃' },
  dead_macron: { spacing: '¯', combining: '̄' },
  dead_breve: { spacing: '˘', combining: '̆' },
  dead_abovedot: { spacing: '˙', combining: '̇' },
  dead_diaeresis: { spacing: '¨', combining: '̈' },
  dead_abovering: { spacing: '˚', combining: '̊' },
  dead_doubleacute: { spacing: '˝', combining: '̋' },
  dead_caron: { spacing: 'ˇ', combining: '̌' },
  dead_cedilla: { spacing: '¸', combining: '̧' },
  dead_ogonek: { spacing: '˛', combining: '̨' },
  dead_belowdot: { spacing: '̣', combining: '̣' },
  dead_hook: { spacing: '̉', combining: '̉' },
  dead_horn: { spacing: '̛', combining: '̛' },
  dead_doublegrave: { spacing: '̏', combining: '̏' },
  dead_belowcomma: { spacing: '̦', combining: '̦' },
  dead_belowring: { spacing: '̥', combining: '̥' },
  dead_belowmacron: { spacing: '̱', combining: '̱' },
  dead_belowcircumflex: { spacing: '̭', combining: '̭' },
  dead_belowtilde: { spacing: '̰', combining: '̰' },
  dead_belowbreve: { spacing: '̮', combining: '̮' },
  dead_belowdiaeresis: { spacing: '̤', combining: '̤' },
  dead_invertedbreve: { spacing: '̑', combining: '̑' },
};

type Sym = { kind: 'char'; value: string } | { kind: 'dead'; keysym: string } | null;

export function keysymToSym(name: string, table: KeysymTable): Sym {
  if (name === 'NoSymbol' || name === 'VoidSymbol') return null;
  if (DEAD_KEYSYMS[name]) return { kind: 'dead', keysym: name };
  const u = /^U([0-9A-Fa-f]{4,6})$/.exec(name);
  if (u?.[1]) return { kind: 'char', value: String.fromCodePoint(parseInt(u[1], 16)) };
  const hex = /^0x0*1([0-9A-Fa-f]{6})$/.exec(name);
  if (hex?.[1]) return { kind: 'char', value: String.fromCodePoint(parseInt(hex[1], 16)) };
  const v = table.get(name);
  return v && !isUnprintable(v) ? { kind: 'char', value: v } : null;
}

interface Section {
  name: string;
  isDefault: boolean;
  body: string;
}

function stripComments(s: string): string {
  return s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '').replace(/^\s*#[^\n]*/gm, '');
}

function matchBrace(s: string, open: number): number {
  let depth = 0;
  for (let i = open; i < s.length; i++) {
    if (s[i] === '{') depth++;
    else if (s[i] === '}' && --depth === 0) return i;
  }
  return s.length;
}

export function parseSymbolsFile(text: string): Section[] {
  const src = stripComments(text);
  const sections: Section[] = [];
  const re = /((?:\w+\s+)*)xkb_symbols\s+"([^"]+)"\s*\{/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    const open = m.index + m[0].length - 1;
    const close = matchBrace(src, open);
    sections.push({ name: m[2] ?? '', isDefault: /\bdefault\b/.test(m[1] ?? ''), body: src.slice(open + 1, close) });
    re.lastIndex = close;
  }
  return sections;
}

type Levels = (string | null)[];
interface Resolved {
  keys: Map<string, Levels>;
  hasLevel3: boolean;
}

export interface XkbResolver {
  resolve(file: string, section: string | null): Resolved;
  keysyms: KeysymTable;
}

/** readFile returns the text of symbols/<name>, or null if it does not exist. */
export function createXkbResolver(readFile: (name: string) => string | null, keysyms: KeysymTable): XkbResolver {
  const files = new Map<string, Section[] | null>();
  const getSections = (file: string) => {
    if (!files.has(file)) {
      const text = readFile(file);
      files.set(file, text === null ? null : parseSymbolsFile(text));
    }
    return files.get(file) ?? null;
  };

  const merge = (into: Resolved, from: Resolved, mode: 'override' | 'augment') => {
    for (const [key, levels] of from.keys) {
      const cur = into.keys.get(key) ?? [];
      const next = [...cur];
      levels.forEach((sym, i) => {
        if (sym === null) return;
        if (mode === 'override' || next[i] == null) next[i] = sym;
      });
      into.keys.set(key, next);
    }
    into.hasLevel3 ||= from.hasLevel3;
  };

  const resolve = (file: string, section: string | null, depth = 0): Resolved => {
    const out: Resolved = { keys: new Map(), hasLevel3: false };
    if (depth > 20) return out;
    if (file === 'level3') out.hasLevel3 = true;
    const sections = getSections(file);
    if (!sections) return out;
    const sec = section ? sections.find((s) => s.name === section) : (sections.find((s) => s.isDefault) ?? sections[0]);
    if (!sec) return out;

    const body = sec.body;
    const re = /\b(include|augment|override|replace)\s+"([^"]+)"|\b(?:(?:replace|override|augment)\s+)?key\s*<(\w+)>\s*\{/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(body))) {
      if (m[2] !== undefined) {
        const stmtMode = m[1] === 'augment' ? 'augment' : 'override';
        // "pc+us(intl)|level3(foo)": + means override, | means augment
        const parts = m[2].split(/(?=[+|])/);
        for (const raw of parts) {
          const partMode = raw.startsWith('|') ? 'augment' : stmtMode;
          const ref = raw.replace(/^[+|]/, '');
          const pm = /^([\w-]+)(?:\(([^)]+)\))?(?::\d+)?$/.exec(ref);
          if (!pm?.[1]) continue;
          merge(out, resolve(pm[1], pm[2] ?? null, depth + 1), partMode);
        }
        continue;
      }
      const keyName = m[3];
      const open = m.index + m[0].length - 1;
      const close = matchBrace(body, open);
      re.lastIndex = close;
      if (!keyName) continue;
      const levels = parseKeyBody(body.slice(open + 1, close));
      if (levels) merge(out, { keys: new Map([[keyName, levels]]), hasLevel3: false }, 'override');
    }
    return out;
  };

  return { resolve: (f, s) => resolve(f, s), keysyms };
}

function parseKeyBody(body: string): Levels | null {
  // drop actions[...] = [...] and turn type[Group1] / symbols[Group1] into plain words
  const cleaned = body
    .replace(/actions\s*\[[^\]]*\]\s*=\s*\[[^\]]*\]/g, '')
    .replace(/\b(\w+)\s*\[\s*Group\d+\s*\]/g, '$1');
  const m = /\[([^\]]*)\]/.exec(cleaned);
  if (!m?.[1]) return null;
  return m[1]
    .split(',')
    .map((t) => t.trim())
    .map((t) => (t === '' || t === 'NoSymbol' ? null : t));
}

export interface XkbRegistryEntry {
  name: string;
  variant: string | null;
  description: string;
  language: string;
  country: string | null;
}

function tag(block: string, name: string): string | null {
  const m = new RegExp(`<_?${name}>([^<]*)</_?${name}>`).exec(block);
  return m?.[1] !== undefined ? decodeXml(m[1].trim()) : null;
}

export function parseXkbRegistry(xml: string): XkbRegistryEntry[] {
  const out: XkbRegistryEntry[] = [];
  for (const lm of xml.matchAll(/<layout>([\s\S]*?)<\/layout>/g)) {
    const block = lm[1] ?? '';
    const [head = '', variantsPart = ''] = block.split('<variantList>');
    const name = tag(head, 'name');
    if (!name) continue;
    const short = tag(head, 'shortDescription');
    const iso639 = /<iso639Id>(\w+)<\/iso639Id>/.exec(head)?.[1] ?? null;
    const language = short && /^[a-z]{2,3}$/.test(short) ? short : (iso639 ?? 'und');
    const country = /<iso3166Id>(\w+)<\/iso3166Id>/.exec(head)?.[1] ?? null;
    out.push({ name, variant: null, description: tag(head, 'description') ?? name, language, country });
    for (const vm of variantsPart.matchAll(/<variant>([\s\S]*?)<\/variant>/g)) {
      const vb = vm[1] ?? '';
      const vname = tag(vb, 'name');
      if (!vname) continue;
      const vshort = tag(vb, 'shortDescription');
      out.push({
        name,
        variant: vname,
        description: tag(vb, 'description') ?? `${name} (${vname})`,
        language: vshort && /^[a-z]{2,3}$/.test(vshort) ? vshort : language,
        country: /<iso3166Id>(\w+)<\/iso3166Id>/.exec(vb)?.[1] ?? country,
      });
    }
  }
  return out;
}

export function xkbLayoutId(entry: Pick<XkbRegistryEntry, 'name' | 'variant'>): string {
  return `linux-${slug(entry.variant ? `${entry.name}-${entry.variant}` : entry.name)}`;
}

const LEVEL_LAYERS = ['normal', 'shift', 'alt', 'shiftAlt'] as const;

export function buildXkbLayout(resolver: XkbResolver, entry: XkbRegistryEntry, ref: string): Layout {
  const resolved = resolver.resolve(entry.name, entry.variant);
  const keys: Record<string, KeyEntry> = {};
  const usedDead = new Map<string, { spacing: string; combining: string }>();
  for (const [xkbName, levels] of resolved.keys) {
    const code = XKB_KEY_CODES[xkbName];
    if (!code) continue;
    // without a level3 switch the third and fourth levels cannot be typed
    const usable = resolved.hasLevel3 ? 4 : 2;
    levels.slice(0, usable).forEach((name, i) => {
      if (!name) return;
      const sym = keysymToSym(name, resolver.keysyms);
      const layer = LEVEL_LAYERS[i];
      if (!sym || !layer) return;
      const entryForKey = (keys[code] ??= {});
      if (sym.kind === 'char') entryForKey[layer] = sym.value;
      else {
        const dead = DEAD_KEYSYMS[sym.keysym];
        if (!dead) return;
        usedDead.set(dead.spacing, dead);
        entryForKey[layer] = { dead: dead.spacing };
      }
    });
  }
  for (const code of Object.keys(keys)) if (!Object.keys(keys[code] ?? {}).length) delete keys[code];

  // The Compose tables live in libX11, not xkeyboard-config, so compositions are
  // derived with Unicode normalisation. Good for Latin letters, which is what dead keys are for.
  const bases = new Set<string>('abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''));
  for (const entryForKey of Object.values(keys)) {
    for (const out of [entryForKey.normal, entryForKey.shift]) {
      if (typeof out === 'string' && codePoints(out).length === 1 && /\p{L}/u.test(out)) bases.add(out);
    }
  }
  const deadKeys: Record<string, Record<string, string>> = {};
  for (const [spacing, dead] of usedDead) {
    const table: Record<string, string> = { ' ': spacing };
    for (const base of [...bases].sort()) {
      const composed = (base + dead.combining).normalize('NFC');
      if (codePoints(composed).length === 1) table[base] = composed;
    }
    deadKeys[spacing] = table;
  }

  return {
    id: xkbLayoutId(entry),
    os: 'linux',
    name: entry.description,
    locale: entry.language,
    keys: sortKeys(keys),
    deadKeys,
    source: { kind: 'xkb', ref, file: `symbols/${entry.name}${entry.variant ? `(${entry.variant})` : ''}` },
  };
}
