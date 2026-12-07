// Draws public/og.png, the picture link previews show. Rendered in a real browser
// with the site's own fonts, so the wordmark ends up as pixels and never falls back
// to whatever serif the previewing app has. Rerun after changing the logo:
//   pnpm exec tsx scripts/seo/og.ts
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const font = (pkg: string) => `data:font/woff2;base64,${readFileSync(require.resolve(pkg)).toString('base64')}`;

const keys = ['@', '€', '{', '}', '\\', '|', '~', '^'];
const html = `<!doctype html><html><head><style>
@font-face { font-family: 'IM Fell English'; src: url(${font('@fontsource/im-fell-english/files/im-fell-english-latin-400-normal.woff2')}); }
@font-face { font-family: 'Caveat'; font-weight: 700; src: url(${font('@fontsource/caveat/files/caveat-latin-700-normal.woff2')}); }
@font-face { font-family: 'Inter'; src: url(${font('@fontsource/inter/files/inter-latin-400-normal.woff2')}); }
html, body { margin: 0; width: 1200px; height: 630px; background: #d9c495; color: #4a2e14; }
.chart { position: absolute; inset: 24px; border: 6px double #4a2e14; border-radius: 8px; box-sizing: border-box; padding: 64px 72px;
  background-color: #e9d7b0;
  background-image: radial-gradient(ellipse at center, transparent 55%, rgb(120 80 30 / 0.22) 100%),
    repeating-linear-gradient(0deg, transparent 0 79px, rgb(74 46 20 / 0.14) 79px 80px),
    repeating-linear-gradient(90deg, transparent 0 79px, rgb(74 46 20 / 0.14) 79px 80px); }
.tag { font: 34px/1.3 Inter, sans-serif; margin: 28px 0 0; max-width: 900px; }
.keys { display: flex; gap: 18px; margin-top: 56px; }
.key { width: 92px; height: 92px; border: 4px solid #4a2e14; border-radius: 14px 18px 15px 17px; background: #fff6dc;
  display: flex; align-items: center; justify-content: center; font: 52px 'IM Fell English', serif; position: relative; }
.key.hit { border-color: #b3261e; box-shadow: 0 0 0 6px rgb(179 38 30 / 0.2); }
.x { position: absolute; right: -22px; top: -36px; font: 700 64px Caveat, cursive; color: #b3261e; }
</style></head><body><div class="chart">
<svg viewBox="0 0 370 64" width="740" height="128" fill="none">
  <rect x="4" y="8" width="56" height="52" rx="10" fill="#D9C08E" stroke="#4A2E14" stroke-width="4" />
  <rect x="12" y="8" width="40" height="38" rx="7" fill="#F4E7C8" stroke="#4A2E14" stroke-width="4" />
  <path d="M23 18 L41 36 M41 18 L23 36" stroke="#B3261E" stroke-width="6" stroke-linecap="round" />
  <text x="76" y="44" font-family="'IM Fell English', Georgia, serif" font-size="34" fill="#4A2E14">What's my keybind<tspan fill="#B3261E">.</tspan></text>
</svg>
<p class="tag">Find the keys for any symbol on your keyboard. Windows, Mac and Linux.</p>
<div class="keys">${keys.map((k, i) => `<div class="key${i === 0 ? ' hit' : ''}">${k}${i === 0 ? '<span class="x">X</span>' : ''}</div>`).join('')}</div>
</div></body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: 'public/og.png' });
await browser.close();
console.log('Wrote public/og.png');
