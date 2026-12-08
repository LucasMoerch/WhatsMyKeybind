# What's my keybind
I got handed a Mac (never used) and a German Wooting keyboard (I'm Danish). Let's just say it took a while to figure out the layout :D

Find out how to type any symbol on your own keyboard. Type or pick a symbol, and the page draws the keys to press on a map of your keyboard.

![The answer for @ on a Danish keyboard on Linux](docs/screenshot.png)

It works out your keyboard as you arrive: the computer from the browser, and the layout from the browser's keyboard map where there is one (Chrome, Edge). Other browsers ask for one to three key presses. Nothing is saved, and nothing you type leaves your browser.

## Run it

```sh
pnpm install
pnpm sync:layouts   # downloads the keyboard data into public/data/
pnpm dev
```

`pnpm build` does the sync and the production build into `dist/`. `pnpm test` and `pnpm test:e2e` run the tests. The design is in [SPEC.md](SPEC.md).

## Landing pages

After the Vite build, `scripts/seo/prerender.ts` writes static pages into `dist/` for search engines and link previews: the home page text, a page per keyboard and per symbol, and an answer page per keyboard and symbol where the answer is worth a page (1037 at the last build). Their answers come from the same resolver as the map, which loads on top of each page. The keyboards and symbols are listed in `scripts/seo/catalog.ts`, the everyday shortcuts in `scripts/seo/shortcuts.ts`, and the "Key not working?" fixes (layout switched by accident, Fn Lock, Num Lock, Sticky Keys and so on) in `scripts/seo/fixes.ts`. It also writes `sitemap.xml`, `robots.txt` and `404.html`.

The site address lives in `scripts/seo/site.ts`, or set `SITE_ORIGIN` when building. `public/og.png` comes from `scripts/seo/og.ts`, and the subset fonts in `src/fonts/` from `scripts/subset-fonts.sh`.

## Data

Keyboard layouts come from [Unicode CLDR](https://cldr.unicode.org/) (macOS and Windows) and [xkeyboard-config](https://gitlab.freedesktop.org/xkeyboard-config/xkeyboard-config) (Linux), and symbol names from the Unicode Character Database. They are downloaded at build time and keep their own licenses.

## License

[MIT](LICENSE)
