# WhatsMyKeybind

A static, client-side web app that answers "how do I type `@` on this keyboard?" for the keyboard you are actually holding and the layout your OS is actually using. Register several physical keyboards (say, a US ANSI Wooting on a MacBook set to Apple Danish), pick a symbol, and get the exact physical keys, drawn on a diagram of your board.

On first visit the app asks three quick questions, one at a time: which OS, then one to four key presses to pin down the layout (on a Danish layout, the key right of P and the key right of L are enough), then whether there is a key between left Shift and Z. "Skip and guess" uses the browser's hints instead and keeps checking them against what you type. Other keyboards, such as one you carry between machines, go through "+ Add keyboard".

The design and its contracts live in [SPEC.md](SPEC.md).

## Quick start

```sh
pnpm install
pnpm sync:layouts      # downloads upstream data into .cache/ and writes public/data/
pnpm dev
```

Behind an HTTP proxy, Node's fetch needs `NODE_USE_ENV_PROXY=1 pnpm sync:layouts`.

| Command | What it does |
| --- | --- |
| `pnpm build` | layout sync, then `tsc` and `vite build` |
| `pnpm build:app` | `tsc` and `vite build` only (reuses `public/data`) |
| `pnpm test` | Vitest: domain, generator and component tests |
| `pnpm test:e2e` | Playwright against the production build, Chromium and WebKit |
| `pnpm check:budget` | fails if entry JS + CSS + both index files exceed 120 KB gzipped |
| `pnpm fixtures:update` | rebuilds `tests/fixtures/normalized` from `tests/fixtures/raw` |

Set `VITE_BASE=/your-repo/` when building for GitHub Pages. Cloudflare Pages works with the default `/`.

## Where the layout data comes from

| Source | Pinned to | Used for |
| --- | --- | --- |
| Unicode CLDR `keyboards/osx`, `keyboards/windows` | `release-43-1` | macOS and Windows layouts |
| xkeyboard-config | 2.41 | Linux layouts |
| libxkbcommon `xkbcommon-keysyms.h` | `xkbcommon-1.13.2` | XKB keysym names to characters |
| ICU `UnicodeData.txt` | `release-77-1` | symbol names |
| CLDR annotations (en, da, sv, no, de, fr, es) | `release-48-2` | search aliases such as "snabel-a" |

Things worth knowing:

- CLDR removed the legacy platform keyboard files in release 44, so the macOS and Windows data is frozen at CLDR 43. Newer OS layouts that Apple or Microsoft added since are not covered.
- xkeyboard-config only lives on gitlab.freedesktop.org. The sync downloads the x.org release tarball, then the GitLab archive, and only falls back to an installed `/usr/share/X11/xkb` if both fail. `public/data/sources.json` records which one was used.
- Linux dead-key results are derived with Unicode normalisation because the X11 Compose tables are not part of xkeyboard-config. Common accents are right; exotic Compose sequences are not modelled.
- Layout files are keyed by `KeyboardEvent.code`. On macOS with ISO hardware, browsers report the top-left key as `IntlBackslash` and the key left of Z as `Backquote`; the diagram and calibration account for that.

## Browser limits the app works around

Browsers do not say which keyboard sent a key, WebHID cannot read keyboard input, and `navigator.keyboard.getLayoutMap()` is Chromium-only and only knows the unshifted layer. So the user picks the active profile, and calibration asks them to press a few landmark keys. The layout map is offered only as an optional pre-filter.
