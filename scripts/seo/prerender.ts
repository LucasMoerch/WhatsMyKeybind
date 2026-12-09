// Turns the built single page into a crawlable site: the home page gets real text,
// and every keyboard and symbol in catalog.ts gets static pages whose answers are
// plain HTML. The interactive map still loads on top of each page. Runs after
// `vite build` and writes straight into dist/.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { noKeyLine, otherWays, type Part } from '../../src/domain/otherWays';
import type { OS, SymbolsIndex } from '../../src/domain/types';
import { answer, Data, type Answer } from './answers';
import { KEYBOARDS, OS_NAME, OS_ORDER, SYMBOLS, type Keyboard, type SymbolPage } from './catalog';
import { buildFixPages, fixesPath } from './fixPages';
import { FIXES } from './fixes';
import { buildShortcutPages, shortcutOsPath, shortcutsPath } from './shortcutPages';
import { absolute, SITE_NAME } from './site';

const DIST = process.argv[2] ?? 'dist';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// JSON inside a script tag must not be able to close it.
const jsonScript = (v: unknown) => JSON.stringify(v).replace(/</g, '\\u003c');

const kbPath = (k: Keyboard) => `/keyboards/${k.slug}/`;
const symPath = (s: SymbolPage) => `/symbols/${s.slug}/`;
const pagePath = (k: Keyboard, s: SymbolPage) => `/keyboards/${k.slug}/${s.slug}/`;
const onA = (k: Keyboard) => `${k.article} ${k.name} keyboard`;
const label = (s: SymbolPage) => (s.chars.length > 1 ? `${s.name} ${s.short}` : s.short);

// ---------------------------------------------------------------------------
// Answers

const data = new Data(join(DIST, 'data'));
const symbols = JSON.parse(readFileSync(join(DIST, 'data', 'symbols-index.json'), 'utf8')) as SymbolsIndex;
// The Unicode name, which is what the symbol panels search for.
const unicodeName = (c: string) => symbols.find((e) => e.c === c)?.n;

type Row = Partial<Record<OS, Answer[]>>;
const table = new Map<string, Row>();
function row(k: Keyboard, s: SymbolPage): Row {
  const key = `${k.slug}/${s.slug}`;
  let r = table.get(key);
  if (!r) {
    r = {};
    for (const os of OS_ORDER) {
      const id = k.ids[os];
      if (id) r[os] = s.chars.map((c) => answer(data, id, os, c, unicodeName(c)));
    }
    table.set(key, r);
  }
  return r;
}

const all = (r: Row) => OS_ORDER.flatMap((os) => r[os] ?? []);
// Printed on the key, at most with Shift: nobody needs a page to find that.
const obvious = (a: Answer) => a.kind === 'key' && !a.deadKey && /^(Shift \+ )?[^+]+$/.test(a.combo);
/** Only pages that answer something a person would search for get built. */
function worthAPage(k: Keyboard, s: SymbolPage): boolean {
  const as = all(row(k, s));
  // A symbol printed on its own key needs no page, unless that key is the one left of
  // Z: then people on boards without it (long left Shift) are the ones searching.
  return as.some((a) => a.kind === 'key') && !as.every((a) => obvious(a) && !a.noIsoKey);
}

const pairs = KEYBOARDS.flatMap((k) => SYMBOLS.filter((s) => worthAPage(k, s)).map((s) => ({ k, s })));
const hasPage = new Set(pairs.map(({ k, s }) => `${k.slug}/${s.slug}`));

function comboText(as: Answer[] | undefined, s: SymbolPage): string {
  if (!as) return '';
  const one = (a: Answer) => (a.kind === 'key' ? a.combo : 'no key');
  return s.chars.length > 1 ? as.map((a) => `${a.char} ${one(a)}`).join(', ') : as.map(one).join(', ');
}

// What the page below offers when no key types the symbol, which differs per computer.
const NO_KEY: Record<OS, string> = {
  windows: 'there is no key for it, but the symbol panel (Win + .) has it',
  macos: 'there is no key for it, but the Character Viewer (Control + Command + Space) has it',
  linux: 'there is no key for it, but Ctrl + Shift + U and its code types it',
};

/** "On Windows and Linux, press AltGr + Q. On a Mac, press Option + L." */
function quickAnswer(k: Keyboard, s: SymbolPage): string {
  const r = row(k, s);
  const groups = new Map<string, OS[]>();
  for (const os of OS_ORDER) {
    const as = r[os];
    if (!as) continue;
    const text = as.every((a) => a.kind === 'key')
      ? s.chars.length > 1
        ? `press ${as.map((a) => `${a.combo} for ${a.char}`).join(' and ')}`
        : `press ${as.map((a) => a.combo).join('')}`
      : as.some((a) => a.kind === 'key')
        ? `press ${as.map((a) => (a.kind === 'key' ? `${a.combo} for ${a.char}` : `the symbol panel for ${a.char}`)).join(' and ')}`
        : NO_KEY[os];
    groups.set(text, [...(groups.get(text) ?? []), os]);
  }
  const who = (oses: OS[]) => oses.map((o) => (o === 'macos' ? 'a Mac' : OS_NAME[o])).join(' and ');
  return [...groups].map(([text, oses]) => `On ${who(oses)}, ${text}.`).join(' ');
}

// ---------------------------------------------------------------------------
// HTML

const template = readFileSync(join(DIST, 'index.html'), 'utf8');
const logo = /<!--seo:logo-->([\s\S]*?)<!--\/seo:logo-->/.exec(template)?.[1]?.trim();
if (!logo || !template.includes('<!--seo:head-->') || !template.includes('<!--seo:bottom-->')) {
  throw new Error('dist/index.html is missing its seo markers. Did index.html change?');
}

const headingFonts = readdirSync(join(DIST, 'assets')).filter((f) => /^im-fell-english-.*\.woff2$/.test(f));

interface Page {
  path: string;
  title: string;
  description: string;
  /** Replaces the logo heading at the top of the chart. Home keeps the logo as its h1. */
  top?: string;
  /** Text below the map, or on the chart itself when the page has no map. */
  bottom: string;
  jsonLd: object[];
  seed?: { q: string; ids: Partial<Record<OS, string>> };
  /** List pages have nothing to type into, so they skip the app's script. */
  app?: boolean;
  noindex?: boolean;
}

const crumbs = (items: [string, string][]) =>
  `<nav aria-label="Breadcrumb" class="font-ui text-sm"><ol class="m-0 flex list-none flex-wrap gap-1.5 p-0">${items
    .map(([name, href], i) =>
      i === items.length - 1 ? `<li aria-current="page">${esc(name)}</li>` : `<li><a class="text-link underline hover:text-mark" href="${href}">${esc(name)}</a> /</li>`,
    )
    .join('')}</ol></nav>`;

const crumbsLd = (items: [string, string][]) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, href], i) => ({ '@type': 'ListItem', position: i + 1, name, item: absolute(href) })),
});

// Copy buttons that work before the app has loaded, and without it: most people who
// search for a symbol only want to paste it once. One small inline script per page.
const copyScript = `<script>document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-copy]');if(!b)return;var s=b.parentNode.querySelector('[data-copied]');var c=b.getAttribute('data-copy');Promise.resolve().then(function(){return navigator.clipboard.writeText(c)}).then(function(){s.textContent='Copied!';setTimeout(function(){s.textContent=''},2500)},function(){s.textContent='Select it and copy: '+c})})</script>`;
const copyRow = (chars: readonly string[]) =>
  `<div class="flex flex-wrap items-center gap-3">${chars
    .map(
      (c) =>
        `<button type="button" data-copy="${esc(c)}" class="rounded-lg bg-ink px-5 py-2.5 font-ui text-base font-semibold text-legend hover:bg-mark">Copy ${esc(c)}</button>`,
    )
    .join('')}<span data-copied role="status" class="font-hand text-2xl font-bold text-mark"></span></div>${copyScript}`;

const top = (h1: string, lede: string, trail?: [string, string][], copy?: readonly string[]) =>
  `<a href="/" class="block w-fit">${logo.replace('w-[200px] min-[760px]:w-[240px]', 'w-[160px] min-[760px]:w-[190px]')}</a>
        ${trail ? crumbs(trail) : ''}
        <h1 class="m-0 text-3xl font-normal min-[760px]:text-[40px]">${h1}</h1>
        <p class="m-0 max-w-[70ch] font-ui text-base">${lede}</p>
        ${copy?.length ? copyRow(copy) : ''}`;

const section = (inner: string) =>
  `<main class="mx-auto mt-3 max-w-[1400px] px-3 pb-10 font-ui text-ink min-[760px]:mt-7 min-[760px]:px-7"><div class="flex flex-col gap-8 rounded-md border-2 border-ink bg-legend px-5 py-6 min-[760px]:px-12 min-[760px]:py-10">${inner}</div></main>`;

const h2 = (t: string) => `<h2 class="m-0 mb-3 font-fell text-2xl font-normal min-[760px]:text-[28px]">${t}</h2>`;
const linkList = (links: [string, string][]) =>
  `<ul class="m-0 grid list-none grid-cols-2 gap-x-6 gap-y-1 p-0 text-sm min-[760px]:grid-cols-4">${links
    .map(([t, href]) => `<li><a class="inline-flex min-h-8 items-center text-link underline hover:text-mark" href="${href}">${t}</a></li>`)
    .join('')}</ul>`;
const cell = (t: string) => `<td class="border-t border-ink/30 py-1.5 pr-4 align-top">${t}</td>`;
const th = (t: string) => `<th scope="col" class="py-1.5 pr-4 text-left font-semibold">${t}</th>`;

function render(p: Page): string {
  const url = absolute(p.path);
  const head = [
    // The heading font is needed for the first paint, and the browser only finds it after the CSS.
    ...headingFonts.map((f) => `<link rel="preload" href="/assets/${f}" as="font" type="font/woff2" crossorigin />`),
    // A noindex page (the 404) has no address of its own to point search engines at.
    p.noindex ? '<meta name="robots" content="noindex" />' : `<link rel="canonical" href="${url}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${esc(SITE_NAME)}" />`,
    `<meta property="og:title" content="${esc(p.title)}" />`,
    `<meta property="og:description" content="${esc(p.description)}" />`,
    p.noindex ? '' : `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${absolute('/og.png')}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="What's my keybind: a keyboard drawn as a treasure map" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    ...p.jsonLd.map((j) => `<script type="application/ld+json">${jsonScript(j)}</script>`),
    p.seed ? `<script type="application/json" id="wmk-page">${jsonScript(p.seed)}</script>` : '',
  ]
    .filter(Boolean)
    .join('\n    ');

  // Replacer functions, not strings: in a replacement string "$&" or "$1" would be
  // expanded, and page text is free to contain a dollar sign.
  let html = template
    .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${esc(p.title)}</title>`)
    .replace(/<meta name="description" content="[^"]*" \/>/, () => `<meta name="description" content="${esc(p.description)}" />`)
    .replace('<!--seo:head-->', () => head);
  if (p.top) html = html.replace(/<!--seo:top-->[\s\S]*?<!--\/seo:top-->/, () => p.top ?? '');
  if (p.app === false) {
    // No map here, so the list goes on the chart itself. Below it, the full-height
    // chart would leave the first screen empty and the list out of sight.
    html = html
      .replace(/\s*<script type="module"[^>]*><\/script>/g, '')
      .replace(/\s*<link rel="modulepreload"[^>]*>/g, '')
      .replace(/<div id="root"[^>]*><\/div>/, () => `<main class="flex flex-col gap-8 font-ui">${p.bottom}</main>`)
      .replace('<!--seo:bottom-->', '');
  } else {
    html = html.replace('<!--seo:bottom-->', () => section(p.bottom));
  }
  // Markers are for this script only.
  return html.replace(/\s*<!--\/?seo:[a-z]+-->/g, '');
}

const written: Page[] = [];
function write(p: Page) {
  const file = join(DIST, p.path, p.path.endsWith('/') ? 'index.html' : '');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, render(p));
  written.push(p);
}

// Cut at the last space before n; a text with no space at all is cut at n itself.
const clip = (s: string, n = 158) => {
  if (s.length <= n) return s;
  const space = s.lastIndexOf(' ', n - 1);
  return `${s.slice(0, space > 0 ? space : n - 1)}…`;
};

// ---------------------------------------------------------------------------
// Pages

const keyboardLinks = KEYBOARDS.map((k): [string, string] => [esc(k.name), kbPath(k)]);
// "€ euro sign", but "é (e with an acute accent)" already starts with its glyph.
const symbolText = (s: SymbolPage) =>
  s.name.startsWith(s.short) ? esc(s.name) : `<span class="font-fell text-lg">${esc(s.short)}</span> ${esc(s.name.replace(/^(the|a|an) /, ''))}`;
const shortcutLinks = OS_ORDER.map((os): [string, string] => [`${OS_NAME[os]} shortcuts`, shortcutOsPath(os)]);
// Each problem links to its entry on /fix/, where the visitor picks their computer.
const fixLinks = FIXES.map((f): [string, string] => [esc(f.name), `${fixesPath}#${f.slug}`]);
const symbolLinks = SYMBOLS.map((s): [string, string] => [symbolText(s), symPath(s)]);

// Home
write({
  path: '/',
  title: "What's my keybind: find any symbol on your keyboard",
  description:
    'Type or paste a symbol and see exactly which keys make it on your keyboard, drawn on a map. Works for Windows, Mac and Linux keyboards in over 100 languages.',
  bottom: (`
    <section>
      ${h2('Find the keys for any symbol')}
      <div class="max-w-[70ch] space-y-3 text-base">
        <p>Where is @ on a German keyboard? How do you type a backslash on a Mac, or a curly bracket on a Danish keyboard? Type or paste the symbol above and the map shows which keys to press on the keyboard in front of you, step by step.</p>
        <p>It works out your keyboard by itself where the browser allows it, and otherwise asks you to press a key or two. It knows ${data.index.length} layouts for Windows, Mac and Linux, taken from Unicode CLDR and xkeyboard-config. Nothing you type leaves your browser.</p>
      </div>
    </section>
    <section>${h2('Symbols on common keyboards')}${linkList(keyboardLinks)}<p class="mt-3 mb-0 text-sm"><a class="text-link underline hover:text-mark" href="/keyboards/">All keyboards</a></p></section>
    <section>${h2('Symbols people look for')}${linkList(symbolLinks)}<p class="mt-3 mb-0 text-sm"><a class="text-link underline hover:text-mark" href="/symbols/">All symbols</a></p></section>
    <section>${h2('Computer shortcuts')}${linkList(shortcutLinks)}<p class="mt-3 mb-0 text-sm"><a class="text-link underline hover:text-mark" href="${shortcutsPath}">All shortcuts for Windows, Mac and Linux</a></p></section>
    <section>${h2('Key not working?')}${linkList(fixLinks)}<p class="mt-3 mb-0 text-sm"><a class="text-link underline hover:text-mark" href="${fixesPath}">All keyboard fixes for Windows, Mac and Linux</a></p></section>`),
  jsonLd: [
    { '@context': 'https://schema.org', '@type': 'WebSite', name: SITE_NAME, url: absolute('/') },
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: SITE_NAME,
      url: absolute('/'),
      applicationCategory: 'UtilitiesApplication',
      operatingSystem: 'Windows, macOS, Linux',
      browserRequirements: 'Requires JavaScript',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      description: 'Shows which keys type any symbol on your keyboard layout, drawn on a map of the keyboard.',
    },
  ],
});

// Keyboards index
write({
  path: '/keyboards/',
  title: `Keyboard layouts: where every symbol is | ${SITE_NAME}`,
  description: `How to type @, €, backslash, brackets and accented letters on ${KEYBOARDS.length} common keyboards, for Windows, Mac and Linux.`,
  top: top('Keyboard layouts', 'Pick your keyboard to see where every common symbol is on it, for Windows, Mac and Linux.', [
    ['Home', '/'],
    ['Keyboards', '/keyboards/'],
  ]),
  bottom: (`<section>${h2('Common keyboards')}${linkList(keyboardLinks)}</section><p class="m-0 text-sm">Not listed? The <a class="text-link underline hover:text-mark" href="/">map on the home page</a> knows ${data.index.length} layouts.</p>`),
  jsonLd: [crumbsLd([['Home', '/'], ['Keyboards', '/keyboards/']])],
  app: false,
});

// Symbols index
write({
  path: '/symbols/',
  title: `How to type symbols on any keyboard | ${SITE_NAME}`,
  description: 'Where @, #, €, backslash, the pipe, brackets, dashes and accented letters are on Windows, Mac and Linux keyboards.',
  top: top('Symbols', 'Pick a symbol to see how to type it on every common keyboard.', [
    ['Home', '/'],
    ['Symbols', '/symbols/'],
  ]),
  bottom: (`<section>${h2('Symbols people look for')}${linkList(symbolLinks)}</section>`),
  jsonLd: [crumbsLd([['Home', '/'], ['Symbols', '/symbols/']])],
  app: false,
});

const header = `<thead><tr>${['', ...OS_ORDER.map((o) => OS_NAME[o])].map(th).join('')}</tr></thead>`;
const comboCell = (r: Row, os: OS, s: SymbolPage) => cell(r[os] ? esc(comboText(r[os], s)) : '<span class="text-faint">not covered</span>');

// One page per keyboard: every symbol in a table.
for (const k of KEYBOARDS) {
  const trail: [string, string][] = [['Home', '/'], ['Keyboards', '/keyboards/'], [`${k.name} keyboard`, kbPath(k)]];
  const rows = SYMBOLS.map((s) => {
    const r = row(k, s);
    const name = hasPage.has(`${k.slug}/${s.slug}`)
      ? `<a class="text-link underline hover:text-mark" href="${pagePath(k, s)}"><span class="font-fell text-lg">${esc(s.short)}</span></a>`
      : `<span class="font-fell text-lg">${esc(s.short)}</span>`;
    return `<tr>${cell(name)}${OS_ORDER.map((os) => comboCell(r, os, s)).join('')}</tr>`;
  }).join('');
  const covered = OS_ORDER.filter((o) => k.ids[o]);
  write({
    path: kbPath(k),
    title: `Symbols on ${onA(k)}: @, €, brackets and more | ${SITE_NAME}`,
    description: clip(`Where @, €, brackets, backslash and every other common symbol is on ${onA(k)}, for Windows, Mac and Linux, with the keys shown on a map.`),
    top: top(`Symbols on ${esc(onA(k))}`, `Type any symbol into the map to see where it is, or pick one from the table below. ${covered.length < 3 ? `Covers ${covered.map((o) => OS_NAME[o]).join(' and ')} only.` : ''}`, trail),
    bottom: (`
      <section>${h2(`Every common symbol on ${esc(onA(k))}`)}
        <div class="overflow-x-auto"><table class="w-full border-collapse text-sm">${header}<tbody>${rows}</tbody></table></div>
        <p class="mt-3 mb-0 text-sm">"No key" means the keyboard has no key for it. Each symbol's page shows the shortcut that still works.</p>
      </section>
      <section>${h2('Other keyboards')}${linkList(keyboardLinks.filter(([, href]) => href !== kbPath(k)))}</section>`),
    jsonLd: [crumbsLd(trail)],
    seed: { q: '', ids: k.ids },
  });
}

// The tools every computer has for a character with no key: the same list the app
// shows. It depends only on the computer, not the keyboard.
const part = (p: Part) =>
  'text' in p
    ? esc(p.text)
    : `<span class="whitespace-nowrap">${('keys' in p ? p.keys : p.typed).map((k) => `<kbd class="keytoken font-ui text-[13px] font-semibold">${esc(k)}</kbd>`).join('keys' in p ? ' + ' : '')}</span>`;
const waysHtml = (char: string, os: OS) =>
  `<ol class="m-0 flex list-none flex-col gap-3 p-0">${otherWays(char, os, unicodeName(char))
    .map(
      (w, i) =>
        `<li class="flex items-baseline gap-3"><span class="font-hand text-2xl font-bold text-mark" aria-hidden="true">${i + 1}</span><span><span class="font-fell text-xl">${esc(w.title)}</span><br /><span class="text-sm leading-7">${w.how.map(part).join('')}</span>${w.note ? `<br /><span class="text-xs text-faint">${esc(w.note)}</span>` : ''}</span></li>`,
    )
    .join('')}</ol>`;

// One page per symbol: every keyboard in a table.
const fallbackFor = (s: SymbolPage) =>
  OS_ORDER.map(
    (os) =>
      `<h3 class="m-0 mt-4 mb-2 font-fell text-xl font-normal">On ${os === 'macos' ? 'a Mac' : OS_NAME[os]}</h3>${s.chars
        .map((c) => (s.chars.length > 1 ? `<p class="m-0 mb-1 font-fell text-lg">${esc(c)}</p>` : '') + waysHtml(c, os))
        .join('')}`,
  ).join('');

for (const s of SYMBOLS) {
  const trail: [string, string][] = [['Home', '/'], ['Symbols', '/symbols/'], [s.short, symPath(s)]];
  const rows = KEYBOARDS.map((k) => {
    const r = row(k, s);
    const name = hasPage.has(`${k.slug}/${s.slug}`) ? `<a class="text-link underline hover:text-mark" href="${pagePath(k, s)}">${esc(k.name)}</a>` : esc(k.name);
    return `<tr>${cell(name)}${OS_ORDER.map((os) => comboCell(r, os, s)).join('')}</tr>`;
  }).join('');
  const fb = fallbackFor(s);
  write({
    path: symPath(s),
    title: `How to type ${label(s)} on any keyboard | ${SITE_NAME}`,
    description: clip(`How to type ${s.name} (${s.short}) on Windows, Mac and Linux, for ${KEYBOARDS.length} keyboards from US and UK to German, French and Nordic. Shown on a map of your own keyboard.`),
    top: top(`How to type ${esc(label(s))}`, `The map below shows the keys for ${esc(s.name)} on your keyboard. The table lists it for every common keyboard.`, trail, s.chars),
    bottom: (`
      <section>${h2(`${esc(s.short)} on common keyboards`)}
        <div class="overflow-x-auto"><table class="w-full border-collapse text-sm">${header}<tbody>${rows}</tbody></table></div>
      </section>
      <section>${h2('When your keyboard has no key for it')}${fb}</section>
      <section>${h2('Other symbols')}${linkList(symbolLinks.filter(([, href]) => href !== symPath(s)))}</section>`),
    jsonLd: [crumbsLd(trail)],
    seed: { q: s.chars[0] ?? '', ids: {} },
  });
}

// The answer pages.
const keySteps = (a: Answer) =>
  `<ol class="m-0 flex list-none flex-col gap-2 p-0">${a.steps
    .map(
      (st, i) =>
        `<li class="flex items-baseline gap-3"><span class="font-hand text-2xl font-bold text-mark" aria-hidden="true">${i + 1}</span><span><span class="font-fell text-xl">${st.verb} <strong>${esc(st.label)}</strong></span><br /><span class="text-sm">${esc(st.hint)}</span></span></li>`,
    )
    .join('')}</ol>`;
// On a Mac the lost key is the ISO top-left one (its own top-left key takes over the
// left-of-Z symbols), so the "between Shift and Z" wording is Windows and Linux only.
const noKeyHtml = (a: Answer) =>
  `<p class="m-0 mb-3 text-sm">${esc(noKeyLine(a.char, a.ansi && a.os !== 'macos', 'this keyboard'))}</p>${waysHtml(a.char, a.os)}`;
const stepList = (a: Answer): string =>
  (a.kind === 'key' ? keySteps(a) : noKeyHtml(a)) +
  (a.noIsoKey
    ? `<div class="mt-3 border-l-2 border-dashed border-ink pl-4"><p class="m-0 mb-2 font-fell text-lg">No key between left Shift and Z?</p>${
        a.noIsoKey.kind === 'key'
          ? `<p class="m-0 mb-2 text-sm">Keyboards with a long left Shift don't have it. Use this instead:</p>${keySteps(a.noIsoKey)}`
          : noKeyHtml(a.noIsoKey)
      }</div>`
    : '');

for (const { k, s } of pairs) {
  const r = row(k, s);
  const trail: [string, string][] = [['Home', '/'], ['Keyboards', '/keyboards/'], [`${k.name} keyboard`, kbPath(k)], [s.short, pagePath(k, s)]];
  const quick = quickAnswer(k, s);
  const dead = all(r).some((a) => a.deadKey);
  const perOs = OS_ORDER.filter((os) => r[os])
    .map((os) => {
      const as = r[os] ?? [];
      const body = as.map((a) => (as.length > 1 ? `<h3 class="m-0 mt-2 mb-2 font-fell text-xl font-normal">${esc(a.char)}</h3>` : '') + stepList(a)).join('');
      return `<section>${h2(`On ${os === 'macos' ? 'a Mac' : OS_NAME[os]}`)}${body}</section>`;
    })
    .join('');
  const elsewhere = KEYBOARDS.filter((o) => o !== k && hasPage.has(`${o.slug}/${s.slug}`)).map((o): [string, string] => [esc(o.name), pagePath(o, s)]);
  const more = SYMBOLS.filter((o) => o !== s && hasPage.has(`${k.slug}/${o.slug}`)).map((o): [string, string] => [symbolText(o), pagePath(k, o)]);
  const firstKey = OS_ORDER.map((os) => r[os]?.[0]).find((a) => a?.kind === 'key');
  write({
    path: pagePath(k, s),
    title: `How to type ${label(s)} on ${onA(k)} | ${SITE_NAME}`,
    // Named first, so the many pages with the same keys still get a description of their own.
    description: clip(`${label(s)} on ${onA(k)}: ${quick} Step by step, with the keys shown on a map.`),
    top: top(`How to type ${esc(label(s))} on ${esc(onA(k))}`, esc(quick), trail, s.chars),
    bottom: (`
      ${perOs}
      ${dead ? `<p class="m-0 max-w-[70ch] text-sm">Some of these start with a dead key: the first press shows nothing until you press the next key. That is normal.</p>` : ''}
      ${more.length ? `<section>${h2(`More symbols on ${esc(onA(k))}`)}${linkList(more)}</section>` : ''}
      ${elsewhere.length ? `<section>${h2(`${esc(s.short)} on other keyboards`)}${linkList(elsewhere)}</section>` : ''}`),
    jsonLd: [
      crumbsLd(trail),
      // Google no longer shows HowTo rich results, but the markup is an honest
      // description of the page and other consumers still read it.
      ...(firstKey
        ? [
            {
              '@context': 'https://schema.org',
              '@type': 'HowTo',
              name: `How to type ${label(s)} on ${onA(k)}`,
              step: OS_ORDER.flatMap((os) => (r[os] ?? []).filter((a) => a.kind === 'key').map((a) => ({ '@type': 'HowToStep', name: `${OS_NAME[os]}: ${a.char}`, text: `${a.combo}.` }))),
            },
          ]
        : []),
    ],
    seed: { q: s.chars[0] ?? '', ids: k.ids },
  });
}

// Everyday shortcuts: screenshot, copy and paste and so on.
for (const p of buildShortcutPages({ esc, top, h2, linkList, crumbsLd, clip, siteName: SITE_NAME })) write(p);

// Key not working? Layout switched by accident, Fn Lock, Num Lock and so on.
for (const p of buildFixPages({ esc, top, h2, linkList, crumbsLd, clip, siteName: SITE_NAME })) write(p);

// 404: served by Cloudflare for any missing path.
write({
  path: '/404.html',
  title: `Page not found | ${SITE_NAME}`,
  description: 'This page is not on the map.',
  top: top('This page is not on the map', 'Try the <a class="text-link underline hover:text-mark" href="/">home page</a>, or pick a keyboard or symbol below.'),
  bottom: (`<section>${h2('Keyboards')}${linkList(keyboardLinks)}</section><section>${h2('Symbols')}${linkList(symbolLinks)}</section>`),
  jsonLd: [],
  app: false,
  noindex: true,
});

// ---------------------------------------------------------------------------
// Sitemap and robots

const indexed = written.filter((p) => !p.noindex);
writeFileSync(
  join(DIST, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${indexed.map((p) => `  <url><loc>${esc(absolute(p.path))}</loc></url>`).join('\n')}\n</urlset>\n`,
);
writeFileSync(join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${absolute('/sitemap.xml')}\n`);

console.log(`Prerendered ${written.length} pages (${pairs.length} answer pages), sitemap has ${indexed.length} URLs.`);
