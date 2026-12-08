// Pages for everyday computer shortcuts: /shortcuts/, one page per computer, and
// one per shortcut and computer ("How to take a screenshot on a Mac"). Plain HTML
// with no app; a few lines of inline script point out the visitor's own computer.
import type { OS } from '../../src/domain/types';
import { OS_NAME, OS_ORDER } from './catalog';
import { kbNote, kbScript, picturer } from './keyboardPicture';
import { SHORTCUTS, type Shortcut, type Way } from './shortcuts';

export interface PageOut {
  path: string;
  title: string;
  description: string;
  top: string;
  bottom: string;
  jsonLd: object[];
  app: false;
}

export interface Helpers {
  esc(s: string): string;
  top(h1: string, lede: string, trail?: [string, string][]): string;
  h2(t: string): string;
  linkList(links: [string, string][]): string;
  crumbsLd(items: [string, string][]): object;
  clip(s: string): string;
  siteName: string;
}

export const shortcutsPath = '/shortcuts/';
export const shortcutOsPath = (os: OS): string => `/shortcuts/${os === 'macos' ? 'mac' : os}/`;
const pagePath = (os: OS, s: Shortcut) => `${shortcutOsPath(os)}${s.slug}/`;
const onOs = (os: OS) => (os === 'macos' ? 'a Mac' : OS_NAME[os]);

const link = (href: string, text: string) => `<a class="text-link underline hover:text-mark" href="${href}">${text}</a>`;

// Same guess as the app makes (src/domain/inference.ts), small enough to inline.
const detect = `var u=navigator.userAgent,os=/Mac|iPhone|iPad/.test(u)?'macos':/Linux|X11|CrOS/.test(u)&&!/Android/.test(u)?'linux':'windows';`;

export function buildShortcutPages(h: Helpers): PageOut[] {
  const { esc } = h;
  const caps = (combo: string[], size = 'text-lg') => combo.map((k) => `<kbd class="keytoken font-fell ${size}">${esc(k)}</kbd>`).join('<span aria-hidden="true">+</span>');
  const keysHtml = (w: Way, size?: string) => w.keys.map((c) => caps(c, size)).join(' <span class="font-ui text-sm">then</span> ');
  const keysText = (w: Way) => w.keys.map((c) => c.join(' + ')).join(', then ');
  const first = (s: Shortcut, os: OS) => s.os[os].groups[0]?.ways[0];

  /** "Copy: Ctrl + C. Cut: Ctrl + X. Paste: Ctrl + V." For Linux, a sentence or two per desktop. */
  const quick = (s: Shortcut, os: OS) => {
    const groups = s.os[os].groups;
    return groups
      .map((g) => {
        const ways = g.ways.slice(0, groups.length > 1 ? 1 : 3).map((w) => `${w.what}: ${keysText(w)}.`);
        return g.title ? `On ${g.title.replace(/ \(.*\)$/, '')}, ${ways.join(' ').replace(/^./, (c) => c.toLowerCase())}` : ways.join(' ');
      })
      .join(' ');
  };

  const pages: PageOut[] = [];
  const hubTrail: [string, string][] = [['Home', '/'], ['Shortcuts', shortcutsPath]];

  // The hub: every shortcut, every computer, the visitor's column marked.
  const rows = SHORTCUTS.map(
    (s) =>
      `<tr><th scope="row" class="border-t border-ink/30 py-2 pr-4 text-left align-top font-semibold">${esc(s.name)}</th>${OS_ORDER.map((os) => {
        const w = first(s, os);
        return `<td data-os-col="${os}" class="border-t border-ink/30 px-2 py-2 align-top">${w ? `<a class="no-underline" href="${pagePath(os, s)}" aria-label="${esc(`${s.name} on ${OS_NAME[os]}: ${keysText(w)}`)}">${keysHtml(w)}</a>` : ''}</td>`;
      }).join('')}</tr>`,
  ).join('');
  // Three columns of key caps don't fit a phone, so there each shortcut is a card
  // with one line per computer instead.
  const cards = SHORTCUTS.map(
    (s) =>
      `<li class="border-t border-ink/30 py-3"><p class="m-0 mb-1.5 font-semibold">${esc(s.name)}</p>${OS_ORDER.map((os) => {
        const w = first(s, os);
        return w
          ? `<a data-os-col="${os}" class="flex flex-wrap items-center gap-x-2 gap-y-1 rounded px-1 py-1.5 no-underline" href="${pagePath(os, s)}"><span class="w-16 shrink-0 font-ui text-sm underline">${OS_NAME[os]}</span><span>${keysHtml(w, 'text-base')}</span></a>`
          : '';
      }).join('')}</li>`,
  ).join('');
  pages.push({
    path: shortcutsPath,
    title: `Keyboard shortcuts for Windows, Mac and Linux | ${h.siteName}`,
    description: 'Screenshot, copy and paste, undo, switch windows, lock the screen, force quit and more: the built-in keyboard shortcuts for Windows, Mac and Linux side by side.',
    top: h.top(
      'Keyboard shortcuts',
      'The everyday shortcuts built into Windows, Mac and Linux, side by side. Your own computer is marked. Pick one for the details.',
      hubTrail,
    ),
    bottom: `<section>
      <ul class="m-0 list-none p-0 min-[760px]:hidden">${cards}</ul>
      <div class="hidden overflow-x-auto min-[760px]:block"><table class="w-full border-collapse text-sm"><thead><tr><th></th>${OS_ORDER.map(
        (os) => `<th scope="col" data-os-col="${os}" class="px-2 py-1.5 text-left font-semibold">${link(shortcutOsPath(os), OS_NAME[os])}<span data-yours hidden> (yours)</span></th>`,
      ).join('')}</tr></thead><tbody>${rows}</tbody></table></div>
      <p class="mt-3 mb-0 text-sm">Where Linux desktops differ, this shows one of GNOME or KDE Plasma. Each page has both.</p>
    </section>
    <script>${detect}document.querySelectorAll('[data-os-col="'+os+'"]').forEach(function(e){e.classList.add('bg-hi');var y=e.querySelector('[data-yours]');if(y)y.hidden=false})</script>`,
    jsonLd: [h.crumbsLd(hubTrail)],
    app: false,
  });

  for (const os of OS_ORDER) {
    const trail: [string, string][] = [...hubTrail, [OS_NAME[os], shortcutOsPath(os)]];
    const items = SHORTCUTS.map((s) => {
      const w = first(s, os);
      return `<li class="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-ink/30 py-2">${link(pagePath(os, s), esc(s.name))}${w ? `<span>${keysHtml(w)}</span>` : ''}</li>`;
    }).join('');
    pages.push({
      path: shortcutOsPath(os),
      title: `${OS_NAME[os]} keyboard shortcuts: screenshot, copy, lock and more | ${h.siteName}`,
      description: h.clip(
        `The built-in ${OS_NAME[os]} keyboard shortcuts people look up most: screenshot, ${SHORTCUTS.slice(1, 6)
          .map((s) => s.name.toLowerCase())
          .join(', ')} and more.`,
      ),
      top: h.top(`${OS_NAME[os]} keyboard shortcuts`, `The everyday shortcuts built into ${os === 'macos' ? 'every Mac' : OS_NAME[os]}.${os === 'linux' ? ' Where desktops differ, this shows one of GNOME or KDE Plasma. Each page has both.' : ''}`, trail),
      bottom: `<section><ul class="m-0 list-none p-0">${items}</ul></section>
        <section>${h.h2('Other computers')}${h.linkList(OS_ORDER.filter((o) => o !== os).map((o): [string, string] => [`${OS_NAME[o]} shortcuts`, shortcutOsPath(o)]))}</section>`,
      jsonLd: [h.crumbsLd(trail)],
      app: false,
    });

    for (const s of SHORTCUTS) {
      const entry = s.os[os];
      const trailS: [string, string][] = [...trail, [s.name, pagePath(os, s)]];
      const pic = picturer(os, esc);
      const groups = entry.groups
        .map(
          (g) =>
            `<section>${g.title ? h.h2(esc(g.title)) : ''}<ul class="m-0 flex list-none flex-col p-0">${g.ways
              .map(
                (w) =>
                  `<li class="grid gap-x-10 gap-y-3 border-t border-ink/25 py-5 first:border-t-0 first:pt-0 min-[900px]:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] min-[900px]:items-center"><div class="flex flex-col gap-1.5"><span class="text-base">${esc(w.what)}</span><span class="flex flex-wrap items-center gap-1">${keysHtml(w)}</span>${w.note ? `<span class="text-sm">${esc(w.note)}</span>` : ''}</div>${pic.figure(w)}</li>`,
              )
              .join('')}</ul></section>`,
        )
        .join('');
      const notes = entry.notes?.length ? `<section class="max-w-[70ch] space-y-2 text-sm">${entry.notes.map((n) => `<p>${esc(n)}</p>`).join('')}</section>` : '';
      // Landed here from a search on the wrong computer: say where the right page is.
      const elsewhere = OS_ORDER.filter((o) => o !== os)
        .map((o) => `<p data-visitor="${o}" hidden class="m-0 rounded-md border-2 border-mark bg-hi px-3 py-2 text-sm">On ${onOs(o)}? ${link(pagePath(o, s), `How to ${esc(s.task)} on ${onOs(o)}`)}</p>`)
        .join('');
      const q = quick(s, os);
      pages.push({
        path: pagePath(os, s),
        title: `How to ${s.task} on ${onOs(os)} | ${h.siteName}`,
        description: h.clip(`${q} The keyboard shortcuts built into ${OS_NAME[os]}, with the keys drawn out.`),
        top: h.top(`How to ${esc(s.task)} on ${esc(onOs(os))}`, esc(q), trailS),
        bottom: `${elsewhere}${pic.defs()}${kbNote(pic)}${groups}${notes}
          <section>${h.h2(`On other computers`)}${h.linkList(OS_ORDER.filter((o) => o !== os).map((o): [string, string] => [`${esc(s.name)} on ${OS_NAME[o]}`, pagePath(o, s)]))}</section>
          <section>${h.h2(`More ${OS_NAME[os]} shortcuts`)}${h.linkList(SHORTCUTS.filter((o) => o !== s).map((o): [string, string] => [esc(o.name), pagePath(os, o)]))}</section>
          <script>${detect}var e=document.querySelector('[data-visitor="'+os+'"]');if(e)e.hidden=false</script>${pic.used() ? kbScript : ''}`,
        jsonLd: [h.crumbsLd(trailS)],
        app: false,
      });
    }
  }
  return pages;
}
