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

## Data

Keyboard layouts come from [Unicode CLDR](https://cldr.unicode.org/) (macOS and Windows) and [xkeyboard-config](https://gitlab.freedesktop.org/xkeyboard-config/xkeyboard-config) (Linux), and symbol names from the Unicode Character Database. They are downloaded at build time and keep their own licenses.

## License

[MIT](LICENSE)
