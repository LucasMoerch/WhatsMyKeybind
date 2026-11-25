// Parser for the legacy CLDR platform keyboard files (keyboards/osx and keyboards/windows),
// which were removed from CLDR in release 44. See SPEC.md sections 1 and 3.3.
import { POSITION_CODES } from '../../src/domain/geometry';
import type { KeyEntry, KeyOutput, Layer, Layout, OS } from '../../src/domain/types';
import { codePoints, decodeCldrEscapes, decodeXml, isUnprintable, parseAttrs, slug } from './text';

export interface CldrFileInfo {
  os: OS;
  locale: string;
  region: string | null;
  variant: string | null;
  id: string;
}

export function cldrFileInfo(file: string): CldrFileInfo | null {
  const m = /^(.+)-t-k0-(osx|windows)(?:-(.+))?\.xml$/.exec(file);
  if (!m || !m[1] || !m[2]) return null;
  const os: OS = m[2] === 'osx' ? 'macos' : 'windows';
  const subtags = m[1].split('-');
  const lang = subtags[0] ?? 'und';
  let script: string | null = null;
  let region: string | null = null;
  const extra: string[] = [];
  for (const t of subtags.slice(1)) {
    if (/^[A-Z][a-z]{3}$/.test(t)) script = t;
    else if (/^([A-Z]{2}|\d{3})$/.test(t)) region = t;
    else extra.push(t.toLowerCase());
  }
  const locale = script ? `${lang}-${script}` : lang;
  const variantParts = [...extra, ...(m[3] ? [m[3]] : [])];
  const variant = variantParts.length ? variantParts.join('-') : null;
  const id = `${os}-${slug([m[1], m[3]].filter(Boolean).join('-'))}`;
  return { os, locale, region, variant, id };
}

type ModToken = 'shift' | 'caps' | 'opt' | 'cmd' | 'ctrl' | 'alt' | 'altGr';

function normaliseToken(t: string): ModToken | null {
  const base = t.replace(/[LR]$/, '');
  if (t === 'altR') return 'altGr';
  switch (base) {
    case 'shift':
    case 'caps':
    case 'opt':
    case 'cmd':
    case 'ctrl':
    case 'alt':
      return base;
    default:
      return null;
  }
}

/** Which of our layers a CLDR keyMap applies to, given its modifiers attribute. */
export function layersForModifiers(modifiers: string | undefined, os: OS): Layer[] {
  if (!modifiers || !modifiers.trim()) return ['normal'];
  const layers = new Set<Layer>();
  for (const alt of modifiers.trim().split(/\s+/)) {
    const required = new Set<ModToken>();
    let unknown = false;
    for (const raw of alt.split('+')) {
      if (raw.endsWith('?')) continue;
      const tok = normaliseToken(raw);
      if (!tok) unknown = true;
      else required.add(tok);
    }
    if (unknown) continue;
    // Windows writes AltGr either as altR or as ctrl+alt
    if (os === 'windows' && required.has('ctrl') && required.has('alt')) {
      required.delete('ctrl');
      required.delete('alt');
      required.add('altGr');
    }
    const key = [...required].sort().join('+');
    const altTok = os === 'macos' ? 'opt' : 'altGr';
    if (key === '') layers.add('normal');
    else if (key === 'shift') layers.add('shift');
    else if (key === 'caps') layers.add('caps');
    else if (key === altTok) layers.add('alt');
    else if (key === [altTok, 'shift'].sort().join('+')) layers.add('shiftAlt');
  }
  return [...layers];
}

interface RawMap {
  code: string;
  to: string;
  transformNo: boolean;
}

export function parseCldrKeyboard(xml: string, meta: { file: string; ref: string }): Layout {
  const info = cldrFileInfo(meta.file);
  if (!info) throw new Error(`Not a CLDR keyboard file name: ${meta.file}`);
  const name = decodeXml(/<name\s+value="([^"]*)"/.exec(xml)?.[1] ?? info.id);

  // dead key candidates: first character of any multi-character transform
  const transforms: { from: string[]; to: string }[] = [];
  for (const m of xml.matchAll(/<transform\s+([^>]*?)\/>/g)) {
    const a = parseAttrs(m[1] ?? '');
    if (a.from === undefined || a.to === undefined) continue;
    transforms.push({ from: codePoints(decodeCldrEscapes(a.from)), to: decodeCldrEscapes(a.to) });
  }
  const deadPrefixes = new Set(transforms.filter((t) => t.from.length >= 2).map((t) => t.from[0] as string));

  const layered: Partial<Record<Layer, Map<string, RawMap>>> = {};
  for (const km of xml.matchAll(/<keyMap(\s[^>]*)?>([\s\S]*?)<\/keyMap>/g)) {
    const attrs = parseAttrs(km[1] ?? '');
    const layers = layersForModifiers(attrs.modifiers, info.os);
    if (!layers.length) continue;
    for (const m of (km[2] ?? '').matchAll(/<map\s+([^>]*?)\/>/g)) {
      const a = parseAttrs(m[1] ?? '');
      const code = a.iso ? POSITION_CODES[a.iso] : undefined;
      if (!code || a.to === undefined) continue;
      const to = decodeCldrEscapes(a.to);
      if (isUnprintable(to)) continue;
      for (const layer of layers) {
        const target = (layered[layer] ??= new Map());
        // first definition wins, in file order
        if (!target.has(code)) target.set(code, { code, to, transformNo: a.transform === 'no' });
      }
    }
  }

  const usedDead = new Set<string>();
  const keys: Record<string, KeyEntry> = {};
  const toOutput = (r: RawMap): KeyOutput => {
    if (!r.transformNo && codePoints(r.to).length === 1 && deadPrefixes.has(r.to)) {
      usedDead.add(r.to);
      return { dead: r.to };
    }
    return r.to;
  };
  for (const layer of ['normal', 'shift', 'alt', 'shiftAlt'] as const) {
    for (const r of layered[layer]?.values() ?? []) (keys[r.code] ??= {})[layer] = toOutput(r);
  }
  // caps only where it is a real quirk, not just the upper-cased normal output
  for (const r of layered.caps?.values() ?? []) {
    const normal = keys[r.code]?.normal;
    const naive = typeof normal === 'string' ? normal.toUpperCase() : undefined;
    const out = toOutput(r);
    if (typeof out === 'string' && out === naive) continue;
    if (typeof out !== 'string' && typeof normal !== 'string' && normal?.dead === out.dead) continue;
    (keys[r.code] ??= {}).caps = out;
  }

  const deadKeys: Record<string, Record<string, string>> = {};
  for (const t of transforms) {
    const [dead, base, ...rest] = t.from;
    if (!dead || !base || rest.length || !usedDead.has(dead) || isUnprintable(t.to)) continue;
    const table = (deadKeys[dead] ??= {});
    if (!(base in table)) table[base] = t.to;
  }

  return {
    id: info.id,
    os: info.os,
    name,
    locale: info.locale,
    keys: sortKeys(keys),
    deadKeys,
    source: { kind: 'cldr', ref: meta.ref, file: `keyboards/${info.os === 'macos' ? 'osx' : 'windows'}/${meta.file}` },
  };
}

export function sortKeys<T>(rec: Record<string, T>): Record<string, T> {
  return Object.fromEntries(Object.entries(rec).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}
