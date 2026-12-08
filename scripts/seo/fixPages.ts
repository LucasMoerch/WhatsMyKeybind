// "Key not working?" pages: /fix/, one page per computer, and one per problem and
// computer ("@ and " are swapped on Windows"). Built like the shortcut pages: plain
// HTML with no app, and a few lines of inline script to point out the visitor's
// own computer.
import type { OS } from '../../src/domain/types';
import { OS_NAME, OS_ORDER } from './catalog';
import { FIXES, type Fix } from './fixes';
import { kbNote, kbScript, picturer } from './keyboardPicture';
import type { Helpers, PageOut } from './shortcutPages';
import type { Way } from './shortcuts';

export const fixesPath = '/fix/';
export const fixOsPath = (os: OS): string => `/fix/${os === 'macos' ? 'mac' : os}/`;
const pagePath = (os: OS, f: Fix) => `${fixOsPath(os)}${f.slug}/`;
const onOs = (os: OS) => (os === 'macos' ? 'a Mac' : OS_NAME[os]);
const fixesFor = (os: OS) => FIXES.filter((f) => f.os[os]);

const link = (href: string, text: string) => `<a class="text-link underline hover:text-mark" href="${href}">${text}</a>`;

// Same guess as the app makes (src/domain/inference.ts), small enough to inline.
const detect = `var u=navigator.userAgent,os=/Mac|iPhone|iPad/.test(u)?'macos':/Linux|X11|CrOS/.test(u)&&!/Android/.test(u)?'linux':'windows';`;

export function buildFixPages(h: Helpers): PageOut[] {
  const { esc } = h;
  const caps = (combo: string[]) => combo.map((k) => `<kbd class="keytoken font-fell text-lg">${esc(k)}</kbd>`).join('<span aria-hidden="true">+</span>');
  const keysHtml = (w: Way) => w.keys.map((c) => caps(c)).join(' <span class="font-ui text-sm">then</span> ');
  const keysText = (w: Way) => w.keys.map((c) => c.join(' + ')).join(', then ');

  /** The first fix with keys, as a sentence: "Go to the next layout: Win + Space." */
  const quick = (f: Fix, os: OS) => {
    const entry = f.os[os];
    const ways = entry?.groups.flatMap((g) => g.ways) ?? [];
    const w = ways.find((x) => x.keys.length) ?? ways[0];
    if (!w) return '';
    return w.keys.length ? `${w.what}: ${keysText(w)}.` : `${w.what}.${w.note ? ` ${w.note}` : ''}`;
  };

  const pages: PageOut[] = [];
  const hubTrail: [string, string][] = [['Home', '/'], ['Key not working?', fixesPath]];

  // The hub: every problem, with a link per computer. The visitor's own is marked.
  const items = FIXES.map(
    (f) =>
      `<li id="${f.slug}" class="flex scroll-mt-4 flex-col gap-1.5 border-t border-ink/30 py-3"><span class="font-semibold">${esc(f.problem)}</span><span class="max-w-[70ch] text-sm">${esc(f.cause)}</span><span class="flex flex-wrap gap-x-2 gap-y-1">${OS_ORDER.filter((os) => f.os[os])
        .map((os) => `<a data-os-col="${os}" class="rounded px-1.5 py-0.5 text-sm text-link underline hover:text-mark" href="${pagePath(os, f)}">Fix it on ${OS_NAME[os]}</a>`)
        .join('')}</span></li>`,
  ).join('');
  pages.push({
    path: fixesPath,
    title: `Key not working? Keyboard fixes for Windows, Mac and Linux | ${h.siteName}`,
    description: h.clip(
      'Keyboard typing the wrong symbols, @ and " swapped, F keys changing the volume, number pad or Shift stuck: what causes it and how to fix it on Windows, Mac and Linux.',
    ),
    top: h.top(
      'Key not working?',
      'Keyboard typing the wrong symbols, keys stuck or doing something else? Most of the time a setting or a shortcut pressed by accident is behind it. Pick the problem, then your computer. Yours is marked.',
      hubTrail,
    ),
    bottom: `<section><ul class="m-0 list-none p-0">${items}</ul></section>
    <section>${h.h2('By computer')}${h.linkList(OS_ORDER.map((o): [string, string] => [`${OS_NAME[o]} fixes`, fixOsPath(o)]))}</section>
    <script>${detect}document.querySelectorAll('[data-os-col="'+os+'"]').forEach(function(e){e.classList.add('bg-hi')})</script>`,
    jsonLd: [h.crumbsLd(hubTrail)],
    app: false,
  });

  for (const os of OS_ORDER) {
    const trail: [string, string][] = [...hubTrail, [OS_NAME[os], fixOsPath(os)]];
    const list = fixesFor(os)
      .map((f) => `<li class="flex flex-col gap-1 border-t border-ink/30 py-2">${link(pagePath(os, f), esc(f.problem))}<span class="text-sm">${esc(quick(f, os))}</span></li>`)
      .join('');
    pages.push({
      path: fixOsPath(os),
      title: `Keyboard not working right on ${onOs(os)}? Common fixes | ${h.siteName}`,
      description: h.clip(
        `Fixes for the keyboard problems people hit most on ${OS_NAME[os]}: ${fixesFor(os)
          .slice(0, 4)
          .map((f) => f.name.toLowerCase())
          .join(', ')} and more.`,
      ),
      top: h.top(`Keyboard fixes for ${esc(OS_NAME[os])}`, `The keyboard problems people run into most on ${esc(onOs(os))}, and the setting or key that causes each.`, trail),
      bottom: `<section><ul class="m-0 list-none p-0">${list}</ul></section>
        <section>${h.h2('Other computers')}${h.linkList(OS_ORDER.filter((o) => o !== os).map((o): [string, string] => [`${OS_NAME[o]} fixes`, fixOsPath(o)]))}</section>`,
      jsonLd: [h.crumbsLd(trail)],
      app: false,
    });

    for (const f of fixesFor(os)) {
      const entry = f.os[os];
      if (!entry) continue;
      const trailF: [string, string][] = [...trail, [f.name, pagePath(os, f)]];
      const pic = picturer(os, esc);
      const groups = entry.groups
        .map(
          (g) =>
            `<section>${g.title ? h.h2(esc(g.title)) : ''}<ul class="m-0 flex list-none flex-col p-0">${g.ways
              .map(
                (w) =>
                  `<li class="grid gap-x-10 gap-y-3 border-t border-ink/25 py-5 first:border-t-0 first:pt-0 min-[900px]:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] min-[900px]:items-center"><div class="flex flex-col gap-1.5"><span class="text-base${w.keys.length ? '' : ' font-semibold'}">${esc(w.what)}</span>${w.keys.length ? `<span class="flex flex-wrap items-center gap-1">${keysHtml(w)}</span>` : ''}${w.note ? `<span class="max-w-[70ch] text-sm">${esc(w.note)}</span>` : ''}</div>${pic.figure(w)}</li>`,
              )
              .join('')}</ul></section>`,
        )
        .join('');
      const notes = entry.notes?.length
        ? `<section class="max-w-[70ch] text-sm">${h.h2(f.slug === 'wrong-characters' ? 'Which layout is it?' : 'Good to know')}<ul class="m-0 flex list-disc flex-col gap-1.5 pl-5">${entry.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul></section>`
        : '';
      // Landed here from a search on the wrong computer: say where the right page is.
      const elsewhere = OS_ORDER.filter((o) => o !== os && f.os[o])
        .map((o) => `<p data-visitor="${o}" hidden class="m-0 rounded-md border-2 border-mark bg-hi px-3 py-2 text-sm">On ${onOs(o)}? ${link(pagePath(o, f), `${esc(f.problem)} on ${onOs(o)}`)}</p>`)
        .join('');
      const others = OS_ORDER.filter((o) => o !== os && f.os[o]);
      const q = quick(f, os);
      pages.push({
        path: pagePath(os, f),
        title: `${f.problem} on ${onOs(os)}: how to fix it | ${h.siteName}`,
        description: h.clip(`${f.cause} ${q}`),
        top: h.top(`${esc(f.problem)} on ${esc(onOs(os))}`, esc(f.cause), trailF),
        bottom: `${elsewhere}${pic.defs()}${kbNote(pic)}${groups}${notes}
          ${f.symbols ? `<section>${h.h2('Still the wrong symbol?')}<p class="m-0 max-w-[70ch] text-sm">${link('/', 'Type the symbol you want on the home page')} and the map shows which keys make it on your keyboard, whatever layout it is set to.</p></section>` : ''}
          ${others.length ? `<section>${h.h2('On other computers')}${h.linkList(others.map((o): [string, string] => [`${esc(f.name)} on ${OS_NAME[o]}`, pagePath(o, f)]))}</section>` : ''}
          <section>${h.h2(`More ${OS_NAME[os]} fixes`)}${h.linkList(fixesFor(os).filter((o) => o !== f).map((o): [string, string] => [esc(o.name), pagePath(os, o)]))}</section>
          <script>${detect}var e=document.querySelector('[data-visitor="'+os+'"]');if(e)e.hidden=false</script>${pic.used() ? kbScript : ''}`,
        jsonLd: [h.crumbsLd(trailF)],
        app: false,
      });
    }
  }
  return pages;
}
