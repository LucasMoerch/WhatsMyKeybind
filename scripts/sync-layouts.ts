// Downloads pinned upstream keyboard data and writes the normalised files in public/data.
//
//   CLDR      unicode-org/cldr @ release-43-1, keyboards/osx + keyboards/windows
//             (the last release with the legacy platform files; they were removed in 44)
//   XKB       xkeyboard-config 2.41 release tarball, or a local tree via XKB_DIR
//   keysyms   libxkbcommon @ xkbcommon-1.13.2, include/xkbcommon/xkbcommon-keysyms.h
//   names     ICU @ release-77-1 UnicodeData.txt
//   aliases   CLDR @ release-48-2 common/annotations
//
// Downloads are cached in .cache/. Behind an HTTP proxy, run with NODE_USE_ENV_PROXY=1.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildLandmarks } from '../src/domain/landmarks';
import { LandmarksSchema, LayoutSchema, LayoutsIndexSchema, SymbolsIndexSchema } from '../src/domain/schemas';
import type { Layout, LayoutIndexEntry } from '../src/domain/types';
import { cldrFileInfo, parseCldrKeyboard } from './lib/cldr';
import { defaultShapeFor } from './lib/shape';
import { buildSymbolsIndex, parseAnnotations, parseUnicodeData } from './lib/symbols';
import { buildXkbLayout, createXkbResolver, parseKeysymHeader, parseXkbRegistry, type XkbRegistryEntry } from './lib/xkb';

const ROOT = join(import.meta.dirname, '..');
const CACHE = join(ROOT, '.cache');
const OUT = join(ROOT, 'public', 'data');

const CLDR_REF = 'release-43-1';
const XKB_VERSION = '2.41';
const XKBCOMMON_REF = 'xkbcommon-1.13.2';
const ICU_REF = 'release-77-1';
const ANNOTATIONS_REF = 'release-48-2';
const ANNOTATION_LANGS = ['en', 'da', 'sv', 'no', 'de', 'fr', 'es'];
// Linux has hundreds of variants; keep the defaults plus the ones people actually ask about.
const XKB_VARIANTS = new Set(['intl', 'altgr-intl', 'mac', 'nodeadkeys', 'dvorak', 'colemak', 'winkeys', 'basic']);
const MIN_LAYOUTS = 100;

function log(msg: string) {
  console.log(`[sync] ${msg}`);
}

async function fetchCached(url: string, file: string): Promise<string> {
  const path = join(CACHE, file);
  if (existsSync(path)) return readFileSync(path, 'utf8');
  const res = await fetch(url);
  if (!res.ok) throw new Error(`GET ${url} -> ${res.status}`);
  const text = await res.text();
  mkdirSync(CACHE, { recursive: true });
  // Written aside and renamed, so a run that dies mid-write never leaves a cut-off
  // file that every later run would trust.
  writeFileSync(`${path}.part`, text);
  renameSync(`${path}.part`, path);
  return text;
}

function syncCldr(): string {
  const dir = join(CACHE, `cldr-${CLDR_REF}`);
  if (!existsSync(join(dir, 'keyboards', 'osx'))) {
    rmSync(dir, { recursive: true, force: true });
    log(`cloning unicode-org/cldr@${CLDR_REF} (keyboards only)`);
    execFileSync('git', ['clone', '--quiet', '--depth', '1', '--filter=blob:none', '--sparse', '--branch', CLDR_REF, 'https://github.com/unicode-org/cldr', dir], {
      stdio: 'inherit',
      env: { ...process.env, GIT_LFS_SKIP_SMUDGE: '1' },
    });
    execFileSync('git', ['-C', dir, 'sparse-checkout', 'set', 'keyboards'], { stdio: 'inherit' });
  }
  return join(dir, 'keyboards');
}

async function syncXkb(): Promise<{ dir: string; origin: string }> {
  if (process.env.XKB_DIR) return { dir: process.env.XKB_DIR, origin: `XKB_DIR=${process.env.XKB_DIR}` };
  const dir = join(CACHE, `xkeyboard-config-${XKB_VERSION}`);
  if (existsSync(join(dir, 'symbols'))) return { dir, origin: `xkeyboard-config ${XKB_VERSION} release tarball (cached)` };
  const sources = [
    { url: `https://www.x.org/releases/individual/data/xkeyboard-config/xkeyboard-config-${XKB_VERSION}.tar.xz`, flag: '-xJf' },
    {
      url: `https://gitlab.freedesktop.org/xkeyboard-config/xkeyboard-config/-/archive/xkeyboard-config-${XKB_VERSION}/xkeyboard-config-xkeyboard-config-${XKB_VERSION}.tar.gz`,
      flag: '-xzf',
    },
  ];
  for (const src of sources) {
    try {
      log(`downloading ${src.url}`);
      const res = await fetch(src.url);
      if (!res.ok) throw new Error(String(res.status));
      mkdirSync(CACHE, { recursive: true });
      const tarball = join(CACHE, `xkb.tar`);
      writeFileSync(tarball, Buffer.from(await res.arrayBuffer()));
      // Unpacked aside first: a half-unpacked folder would pass the symbols check above next time.
      const part = `${dir}.part`;
      rmSync(part, { recursive: true, force: true });
      mkdirSync(part, { recursive: true });
      execFileSync('tar', [src.flag, tarball, '-C', part, '--strip-components=1']);
      rmSync(tarball);
      renameSync(part, dir);
      return { dir, origin: src.url };
    } catch (err) {
      log(`  failed: ${(err as Error).message}`);
    }
  }
  // The installed copy is whatever version the machine has, so it is opt-in: a CI run
  // that quietly built from it would publish different keyboards without anyone noticing.
  const local = '/usr/share/X11/xkb';
  if (process.env.ALLOW_LOCAL_XKB === '1' && existsSync(join(local, 'symbols'))) {
    log(`WARNING: upstream xkeyboard-config unreachable, using the installed copy at ${local}`);
    return { dir: local, origin: `local ${local} (upstream unreachable)` };
  }
  throw new Error('No xkeyboard-config source available. Set XKB_DIR to a checkout, or ALLOW_LOCAL_XKB=1 to use the installed copy.');
}

function readRegistry(dir: string): XkbRegistryEntry[] {
  for (const name of ['base.xml', 'evdev.xml', 'base.xml.in']) {
    const p = join(dir, 'rules', name);
    if (existsSync(p)) return parseXkbRegistry(readFileSync(p, 'utf8'));
  }
  throw new Error(`No rules/base.xml in ${dir}`);
}

async function main() {
  const layouts: Layout[] = [];
  const index: LayoutIndexEntry[] = [];
  const add = (layout: Layout, region: string | null, variant: string | null) => {
    if (index.some((e) => e.id === layout.id)) throw new Error(`duplicate layout id ${layout.id}`);
    // Skip layouts that type almost nothing on the main block (input-method stubs).
    if (Object.keys(layout.keys).length < 20) return;
    const parsed = LayoutSchema.safeParse(layout);
    if (!parsed.success) throw new Error(`${layout.id} (${layout.source.file}) failed validation: ${parsed.error.message.slice(0, 500)}`);
    layouts.push(parsed.data);
    index.push({
      id: layout.id,
      os: layout.os,
      name: layout.name,
      locale: layout.locale,
      region,
      defaultShape: defaultShapeFor(layout.os, layout.locale, region, variant ?? layout.id, Object.keys(layout.keys)),
      file: `layouts/${layout.id}.json`,
    });
  };

  const cldrDir = syncCldr();
  for (const sub of ['osx', 'windows']) {
    for (const file of readdirSync(join(cldrDir, sub)).sort()) {
      const info = cldrFileInfo(file);
      if (!info) continue;
      add(parseCldrKeyboard(readFileSync(join(cldrDir, sub, file), 'utf8'), { file, ref: CLDR_REF }), info.region, info.variant);
    }
  }

  const xkb = await syncXkb();
  const keysyms = parseKeysymHeader(
    await fetchCached(
      `https://raw.githubusercontent.com/xkbcommon/libxkbcommon/${XKBCOMMON_REF}/include/xkbcommon/xkbcommon-keysyms.h`,
      `xkbcommon-keysyms-${XKBCOMMON_REF}.h`,
    ),
  );
  const resolver = createXkbResolver((name) => {
    const p = join(xkb.dir, 'symbols', name);
    return existsSync(p) ? readFileSync(p, 'utf8') : null;
  }, keysyms);
  const xkbRef = `xkeyboard-config-${XKB_VERSION}`;
  for (const entry of readRegistry(xkb.dir)) {
    if (entry.variant !== null && !XKB_VARIANTS.has(entry.variant)) continue;
    const layout = buildXkbLayout(resolver, entry, xkbRef);
    if (!index.some((e) => e.id === layout.id)) add(layout, entry.country, entry.variant);
  }

  const unicodeData = parseUnicodeData(
    await fetchCached(`https://raw.githubusercontent.com/unicode-org/icu/${ICU_REF}/icu4c/source/data/unidata/UnicodeData.txt`, `UnicodeData-${ICU_REF}.txt`),
  );
  const annotations = [];
  for (const lang of ANNOTATION_LANGS) {
    annotations.push(
      parseAnnotations(
        await fetchCached(
          `https://raw.githubusercontent.com/unicode-org/cldr/${ANNOTATIONS_REF}/common/annotations/${lang}.xml`,
          `annotations-${ANNOTATIONS_REF}-${lang}.xml`,
        ),
      ),
    );
  }
  const symbols = SymbolsIndexSchema.parse(buildSymbolsIndex({ unicodeData, annotations, maxAliases: 5 }));

  if (layouts.length < MIN_LAYOUTS) throw new Error(`only ${layouts.length} layouts generated, need ${MIN_LAYOUTS}`);

  rmSync(join(OUT, 'layouts'), { recursive: true, force: true });
  mkdirSync(join(OUT, 'layouts'), { recursive: true });
  for (const l of layouts) writeFileSync(join(OUT, 'layouts', `${l.id}.json`), JSON.stringify(l));
  index.sort((a, b) => a.os.localeCompare(b.os) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  writeFileSync(join(OUT, 'layouts-index.json'), JSON.stringify(LayoutsIndexSchema.parse(index)));
  writeFileSync(join(OUT, 'symbols-index.json'), JSON.stringify(symbols));
  writeFileSync(join(OUT, 'landmarks.json'), JSON.stringify(LandmarksSchema.parse(buildLandmarks(layouts))));
  // The page loads only its own computer's third of this on a first visit.
  for (const os of ['windows', 'macos', 'linux'] as const) {
    writeFileSync(join(OUT, `landmarks-${os}.json`), JSON.stringify(LandmarksSchema.parse(buildLandmarks(layouts.filter((l) => l.os === os)))));
  }

  const counts = { macos: 0, windows: 0, linux: 0 };
  for (const e of index) counts[e.os]++;
  const sources = {
    cldr: { repo: 'unicode-org/cldr', ref: CLDR_REF },
    xkeyboardConfig: { version: XKB_VERSION, origin: xkb.origin },
    keysyms: { repo: 'xkbcommon/libxkbcommon', ref: XKBCOMMON_REF },
    unicodeData: { repo: 'unicode-org/icu', ref: ICU_REF },
    annotations: { repo: 'unicode-org/cldr', ref: ANNOTATIONS_REF, langs: ANNOTATION_LANGS },
    counts: { ...counts, total: index.length, symbols: symbols.length },
  };
  writeFileSync(join(OUT, 'sources.json'), JSON.stringify(sources, null, 2) + '\n');
  log(`layouts: macos ${counts.macos}, windows ${counts.windows}, linux ${counts.linux}, total ${index.length}; symbols ${symbols.length}`);
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
