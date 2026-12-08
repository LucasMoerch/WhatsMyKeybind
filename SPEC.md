# WhatsMyKeybind specification

Status: frozen for v0.1 (Phase 1). Changes after this point need a note in the changelog section at the bottom.

WhatsMyKeybind is a static, client-side web app. A user registers the physical keyboards they own, says which OS input source each one is used with, and then asks "how do I type `@`?". The app answers with the exact physical keys to press, shown on a diagram of their keyboard.

## 1. Platform facts the design depends on

These were checked before writing the spec. Where the original brief was wrong, the correction is noted.

| Fact | Consequence |
| --- | --- |
| `KeyboardEvent` has no device id, vendor id or product name. | The user picks the active profile; the app never guesses which keyboard is in use. |
| WebHID cannot read keyboard input reports (usage page 0x07 is blocklisted) and is missing in Safari and Firefox. | Not used at all. |
| `navigator.keyboard.getLayoutMap()` exists only in Chromium, only in secure contexts, only reports the unshifted layer, and on macOS reflects the active input source. | Used as an optional, clearly labelled pre-filter in calibration. Never required. |
| `KeyboardEvent.code` names the physical key position as reported by the OS, using the USB HID naming of a US keyboard. On macOS with an ISO keyboard, the key left of `1` reports `IntlBackslash` and the key left of `Z` reports `Backquote` (macOS swaps virtual keycodes 10 and 50 for ISO hardware). | The diagram maps physical positions to codes per OS and shape (section 2.2). Calibration detects this swap. |
| CLDR removed the legacy platform keyboard XMLs (`keyboards/osx`, `keyboards/windows`) in release 44. The brief assumed they are current. | The generator pins CLDR tag `release-43-1`, the last release that ships them. |
| CLDR never had Linux layouts. | Linux layouts come only from xkeyboard-config (XKB). |
| xkeyboard-config is hosted on gitlab.freedesktop.org, with no GitHub mirror. | The generator downloads a pinned release tarball; it can be pointed at a local checkout or an installed `/usr/share/X11/xkb` with `XKB_DIR`. The source actually used is recorded in `public/data/sources.json`. |
| Windows Alt codes (`Alt` + `0` + decimal) need a numeric keypad and only cover the active ANSI code page (CP-1252 for Western locales). TKL and 60% boards have no numpad. | The Windows fallback only offers Alt codes for CP-1252 characters, and flags them when the profile has no numpad. The emoji and symbol panel (`Win` + `.`) is always offered. |
| Linux `Ctrl` + `Shift` + `U` is an IBus/GTK feature. It does not work in every toolkit. | The fallback text says so. |

## 2. Keyboard coordinate model

### 2.1 Positions and codes

Physical keys are identified by ISO 9995 position ids (`E00`, `D11`, `B00`, ...), the same grid CLDR uses. A position is where the key sits; a code is what the browser reports. Layout files are keyed by code because that is what calibration and the live tester observe.

Main block, row by row (left to right):

| Row | Positions and default codes |
| --- | --- |
| E | `E00 Backquote`, `E01..E10 Digit1..Digit0`, `E11 Minus`, `E12 Equal`, `E13 IntlYen` (JIS only), `Backspace` |
| D | `Tab`, `D01..D10 KeyQ..KeyP`, `D11 BracketLeft`, `D12 BracketRight`, `D13 Backslash` (ANSI only) |
| C | `CapsLock`, `C01..C09 KeyA..KeyL`, `C10 Semicolon`, `C11 Quote`, `C12 Backslash` (ISO and JIS), `Enter` |
| B | `ShiftLeft`, `B00 IntlBackslash` (ISO only), `B01..B07 KeyZ..KeyM`, `B08 Comma`, `B09 Period`, `B10 Slash`, `B11 IntlRo` (JIS only), `ShiftRight` |
| A | `ControlLeft`, `MetaLeft`, `AltLeft`, (`NonConvert` JIS), `A03 Space`, (`Convert`, `KanaMode` JIS), `AltRight`, `MetaRight`, `ContextMenu`, `ControlRight` |

Shape membership:

- **ANSI**: no `B00`, no `C12`, no `E13`, no `B11`. Backslash sits at `D13`.
- **ISO**: adds `B00`; Backslash moves to `C12`; tall Enter.
- **JIS**: adds `E13` and `B11`; Backslash at `C12`; no `B00`; adds `NonConvert`, `Convert`, `KanaMode` around a shorter Space.

### 2.2 OS position-to-code overrides

`codeAt(position, os, shape)` returns the default code above, except:

- `os = macos` and `shape = iso`: `E00 -> IntlBackslash`, `B00 -> Backquote`.

Nothing else is overridden. Layout data from CLDR is already keyed by macOS virtual keycode (`keycode 10 -> B00 -> IntlBackslash`, `keycode 50 -> E00 -> Backquote`), so it matches what the browser reports without further correction.

### 2.3 Form factors

- **TKL**: main block plus `Escape`, `F1..F12`, `PrintScreen`, `ScrollLock`, `Pause`, the six-key nav cluster (`Insert`, `Home`, `PageUp`, `Delete`, `End`, `PageDown`) and arrows. No numpad.
- **60%**: main block only. Position `E00` carries `Escape`. Everything else lives on the Fn layer. Fn hints use the most common convention and say "varies by board":
  - the code that `E00` emits on TKL (usually `Backquote`): `Fn + Esc`
  - `Delete`: `Fn + Backspace`
  - `F1..F12`: `Fn + 1..=`
  - arrows, nav cluster, `PrintScreen`: "on your board's Fn layer" (no single convention exists).

### 2.4 Diagram geometry

Each key is `{ position?, code, x, y, w, h, shape? }` in key units (1u = one alpha key). Rows are 1u apart. The ISO Enter is drawn as an L-shaped path spanning rows D and C. Widths follow the common 60% ANSI/ISO/JIS reference boards (Tab 1.5, Caps 1.75, LShift 2.25 ANSI / 1.25 ISO / 2.25 JIS, Space 6.25 ANSI/ISO / 4.75 JIS).

## 3. Data contracts

All files are JSON and validated with Zod at build time (every generated file) and at runtime (every fetched file and every profile read from storage, hash or import).

### 3.1 Shared enums

```ts
type OS = 'macos' | 'windows' | 'linux';
type PhysicalShape = 'ansi' | 'iso' | 'jis';
type FormFactor = '60' | 'tkl';
type Layer = 'normal' | 'shift' | 'alt' | 'shiftAlt' | 'caps';
```

`alt` means Option on macOS and AltGr (right Alt, or Ctrl + Alt on Windows) on Windows and Linux. The UI labels it per OS.

### 3.2 `public/data/layouts-index.json`

```ts
interface LayoutIndexEntry {
  id: string;            // `${os}-${slug}`, lowercase, [a-z0-9-]
  os: OS;
  name: string;          // upstream display name, e.g. "Danish", "United States-International"
  locale: string;        // BCP 47 language (and script), e.g. "da", "az-Cyrl"
  region: string | null; // ISO 3166 region if the upstream id has one, e.g. "GB"
  defaultShape: PhysicalShape;
}
// The layout itself is always at data/layouts/<id>.json, so the index does not repeat the path.
type LayoutsIndex = LayoutIndexEntry[];
```

`defaultShape` is a hint for the profile form. Rule: `jis` for `ja`; `ansi` for US English (no region), `en-CA`, `en-AU`, `en-IN`, `ko`, `zh*`, `th`, `he`, `ar`, `fa` and any `en` Dvorak/Colemak variant; `iso` otherwise.

### 3.3 `public/data/layouts/<id>.json`

```ts
type KeyOutput = string | { dead: string };   // literal text, or a dead-key trigger
type KeyEntry = Partial<Record<Layer, KeyOutput>>;
interface Layout {
  id: string; os: OS; name: string; locale: string;
  keys: Record<KeyCode, KeyEntry>;            // only printable main-block keys
  deadKeys: Record<string, Record<string, string>>; // deadChar -> base -> result
  source: { kind: 'cldr' | 'xkb'; ref: string; file: string };
}
```

Rules:

- `caps` is stored only when it differs from what `normal` with Caps Lock would naively give (upper-cased `normal`). That keeps the files small and makes real quirks visible.
- A key output is a dead key when it is the first character of at least one transform with a following character, and the mapping is not marked `transform="no"` (CLDR), or when it is a `dead_*` keysym (XKB).
- `deadKeys[dead][base]` only lists single-character bases. `deadKeys[dead][' ']` (space) gives the dead character itself where the source defines it.
- For XKB, dead-key compositions are derived as `NFC(base + combining mark)` for the standard `dead_*` keysyms, because the X11 Compose tables live outside xkeyboard-config. Only results that normalise to a single code point are kept.

### 3.4 `public/data/symbols-index.json`

```ts
interface SymbolEntry {
  c: string;       // the character (its code point is worked out from it, not stored)
  n: string;       // Unicode name, e.g. "COMMERCIAL AT"
  a: string[];     // aliases, lowercase: CLDR annotations (en, da, sv, no, de, fr, es) plus a small curated list
  g: Category[];   // categories
}
type Category = 'punctuation' | 'brackets' | 'quotes' | 'currency' | 'nordic' | 'accented'
  | 'math' | 'arrows' | 'typography' | 'greek' | 'technical' | 'superscript';
```

The index covers ASCII punctuation and symbols, Latin-1 Supplement, Latin Extended-A, General Punctuation, superscripts and subscripts, currency, letterlike symbols, number forms, arrows, mathematical operators, the Mac modifier glyphs in Miscellaneous Technical, and Greek letters. Any other character can still be resolved: typing a glyph that is not in the index produces an ad-hoc entry.

### 3.5 `public/data/landmarks-<os>.json` (lazy, used by the first-visit questions and passive learning)

One file per computer, since a visitor only ever needs their own. `landmarks.json` with every layout is still written for scripts.

```ts
interface Landmarks {
  codes: KeyCode[];                     // fixed order of the 48 printable main-block codes
  layouts: Record<string, { n: string[]; s: string[] }>; // per layout id: normal and shift outputs in `codes` order, "" if none, dead keys as "Dead:<char>"
}
```

### 3.6 What the page knows about the visitor's keyboard

There are no saved profiles. The page works out one keyboard per visit (`src/lib/remember.ts`):

```ts
interface Detected {
  os: OS;
  layoutId: string;
  shape: PhysicalShape;
  how: 'map' | 'keys' | 'language' | 'you'; // layout map, key presses, browser-language guess, picked by hand
  shapeAssumed?: boolean;  // ISO/ANSI taken from what is usual for the layout, not seen
  wideEnter?: boolean;     // one-row Enter on an ISO board; only the person can say
}
```

- Only what took the person effort (`keys`, `you`, or an answered Enter question) is kept, in `sessionStorage['wmk.keyboard.v1']`, so a reload in the same tab does not ask again. Nothing goes to `localStorage`, and leftovers from the old profile versions are deleted.
- A stored value is checked field by field on load; anything malformed, or a layout id the index no longer has, is dropped and the questions run again.
- The resolver still takes a `KeyboardProfile` (section 3.9 and `src/domain/types.ts`), built on the fly from `Detected` with `formFactor: 'tkl'` and no modifier swaps. The swap and 60% paths in the resolver are unused by the app and could be removed.

### 3.7 Storage

Only the `sessionStorage` key above, and `localStorage['wmk-theme']` for the day or night map. No export, no URL hash.

### 3.8 Calibration types

`src/domain/calibration.ts` keeps the landmark matching and the `getLayoutMap` pre-filter (D-CAL-5, D-CAL-6). The four-step wizard it was written for is gone; the questions are in 4.3.

### 3.9 Resolver output

```ts
interface PhysicalModifier { code: ModifierCode | 'Fn'; role: OsModifierRole | 'fn' | 'capsLock'; label: string }
interface KeyStroke {
  code: KeyCode;
  layer: Layer;
  modifiers: PhysicalModifier[];  // physical keys to hold, already translated through modifierSwaps
  keyLabel: string;               // legend printed on the user's keycap for `code`
  fnHint: string | null;          // 60% only, when `code` is not on the board
}
type Resolution =
  | { kind: 'direct'; cost: number; stroke: KeyStroke }
  | { kind: 'deadKey'; cost: number; dead: string; steps: [KeyStroke, KeyStroke] }
  | { kind: 'unicode'; cost: number; os: OS; codepoint: string };
interface ResolveResult {
  char: string;
  options: Resolution[];            // ranked, cheapest first
  unreachable: { code: KeyCode; layer: Layer }[]; // the layout produces the char there, but the physical board has no such key
}
```

## 4. Algorithms

### 4.1 Resolver

1. Collect direct chords: every `(code, layer)` in the OS layout whose output equals the target.
2. Drop chords whose code is not physically present for the profile's shape (section 2.1, after the override in 2.2). Record them in `unreachable`.
3. Cost: `normal 0`, `shift 1`, `alt 2`, `shiftAlt 3`, `caps 4`, plus `2` if the key needs the Fn layer on a 60% board.
4. Collect dead-key sequences: for each `deadKeys[d][base] === target`, take the cheapest reachable stroke producing `{ dead: d }` and the cheapest reachable direct stroke producing `base`. Cost is `10 + step1 + step2` so any direct chord ranks first.
5. Modifiers for a layer are roles: `shift` -> `[shift]`, `alt` -> `[option]` (macOS) or `[altGr]`, `shiftAlt` -> both, `caps` -> Caps Lock toggled. Each role becomes a physical key: the first code (left before right) whose effective role (swap or default) matches. If no physical key carries `altGr` on Windows, use `ControlLeft + AltLeft`. If none carries `option` on macOS, report the role name with `(remapped away)`.
6. If there are no direct or dead-key options, add one `unicode` option with the code point. What to do instead (symbol panel, Character Viewer, Compose, Alt and Word codes, the copy button) comes from `src/domain/otherWays.ts`, not from the resolver.
7. Sort by cost, then by code for stability.

### 4.2 First visit: detect what the browser can tell

1. **OS** from the user agent. A touch screen with no mouse (`(hover: none) and (pointer: coarse)`) or a phone-width window skips detection: it shows Computer and Language pickers, starting from Windows and the browser language.
2. **Layout** from `navigator.keyboard.getLayoutMap()` where Chromium offers it (not Brave, Firefox or Safari). The map's plain layer is matched against the landmarks of that OS.
3. **Shape** (ISO/ANSI) cannot be read, so it is assumed from the layout (`defaultShape`) with `shapeAssumed: true`. On ISO, the Enter question (tall or wide) is asked once, answered by tapping or by pressing 1 or 2.

### 4.3 Key questions and passive learning

1. Without a layout map, the page asks for one key at a time (`src/domain/onboarding.ts`), each described by where it sits ("the key just right of L", "Shift and 2 together"). The next key is the one that splits the remaining layouts most evenly. Any landmark key pressed counts, not only the one asked for. Presses with AltGr, Alt, Ctrl or Meta are set aside with a note. Tab, Enter, Escape and F-keys are never captured, so the screen is not a keyboard trap.
2. It stops when one layout family is left or after a few presses; ties go to the browser language, then plain variants, then a fixed popularity order. "I can't find that key" moves to another key, and "Skip, I'll pick from a list" opens the chooser with the language guess.
3. **Passive learning** keeps checking a `language` guess against what is typed anywhere on the page. A contradiction switches the map, with Undo. A map the browser read or the person picked is never switched, only questioned with "Use that map". Pressing the ISO-only key fixes an assumed ANSI shape. AltGr presses (`getModifierState('AltGraph')`, which Linux and macOS report with `altKey` false) and presses no layout explains are ignored.
4. "Wrong map?" opens the chooser (computer, language in plain words, Enter shape), and "Not sure?" there reruns the key questions.

## 5. Acceptance test matrix

IDs are used as test titles so the matrix can be traced to code.

### Domain (Vitest, `tests/domain/`)

| ID | Case |
| --- | --- |
| D-RES-1 | `@` on Apple Danish OS layout with US ANSI keycaps resolves to Option + `Backslash`, labelled "\\" on the keycap (verified against CLDR: Apple Danish puts `@` on Option + the `'` key, keycode 42). |
| D-RES-2 | `@` on macOS US resolves to Shift + `Digit2`. |
| D-RES-3 | `@` on Windows Danish resolves to AltGr + `Digit2`. |
| D-RES-4 | `@` on Linux XKB Danish resolves to AltGr + `Digit2`. |
| D-RES-5 | `{` on Windows US-International resolves to Shift + `BracketLeft`. |
| D-RES-6 | Direct chords are ranked before dead-key sequences and by layer cost. |
| D-RES-7 | `$` on Apple Danish with an ANSI board lists `IntlBackslash` as unreachable. |
| D-DEAD-1 | `ê` on Windows US-International resolves to dead `^` (Shift + `Digit6`) then `e`. (`é` is not a good test there: US-International also has it directly on AltGr + E.) |
| D-DEAD-2 | `ü` on macOS Danish resolves to dead `¨` (BracketRight) then `u`. |
| D-DEAD-3 | `ñ` on Linux Danish resolves through a dead tilde. |
| D-MOD-1 | A macOS profile with Windows keycaps and `{ AltLeft: 'command', MetaLeft: 'option' }` tells the user to hold the key printed "Win" for Option. |
| D-MOD-2 | Default macOS profile maps Option to `AltLeft`. |
| D-MOD-3 | Windows profile with no AltGr key falls back to Ctrl + Alt. |
| D-FB-1 | A symbol no key types comes back as a `unicode` option with its code point. |
| D-FB-3 | Linux Danish types `→` directly, so only `✓` falls back. |
| D-FB-4 | Characters outside the basic plane keep their full code point. |
| D-CAL-5 | A `Dead` key event matches a dead landmark. |
| D-CAL-6 | getLayoutMap pre-filter keeps layouts with at least 90% agreement. |
| D-GEO-1 | ANSI, ISO and JIS have the right shape-specific keys, and 60% omits F-row, nav and arrows. |
| D-GEO-2 | `codeAt('E00','macos','iso')` is `IntlBackslash`; on Windows it is `Backquote`. |
| D-SYM-1 | Search finds `@` by glyph, by "commercial at", by "0040", "U+0040", by alias "snabel-a" and by category. |
| D-SYM-2 | A glyph not in the index yields an ad-hoc entry. |
| D-GEN-1 | CLDR parser maps ISO positions to codes and modifier sets to layers for the macOS Danish fixture. |
| D-GEN-2 | CLDR parser detects dead keys from transforms and ignores `transform="no"`. |
| D-GEN-3 | Windows parser maps `altR` and `ctrl+alt` to `alt`. |
| D-GEN-4 | XKB parser resolves includes, keysyms and levels for the Danish fixture. |
| D-GEN-5 | Normalised fixtures equal the committed expected JSON. |
| D-GEN-6 | Every file in `public/data` validates against its Zod schema, and there are at least 100 layouts (skipped with a clear message if the sync has not run). |

### UI (React Testing Library, `tests/components/`)

| ID | Case |
| --- | --- |
| U-DET-1 | With a layout map nothing is asked and nothing is saved; 1b: pressing 2 answers the Enter question. |
| U-DET-2 | Without a layout map it asks key clues one at a time and keeps the answer for the visit; 2b to 2e: every press gets feedback, unknown keyboards are said so, Tab and Enter are never trapped. |
| U-DET-3 | "Wrong map?" picks the computer and the language in plain words. |
| U-DET-4 | "Skip, I'll pick from a list" opens the chooser. |
| U-LEARN-1 | Typing that contradicts a guessed layout switches it, with Undo restoring it. |
| U-LEARN-2 | Pressing the key only ISO boards have puts it on the map. |
| U-LOAD-1 | A failed layout fetch shows an error state with retry. |

### E2E (Playwright, Chromium, WebKit and Firefox, `tests/e2e/`)

| ID | Case |
| --- | --- |
| E-0 | Without a layout map the clues find Linux Danish and `@` is AltGr + 2; 0b: with a layout map nothing is asked; 0c: "Not sure?" asks the clues anyway. |
| E-1 | "Wrong map?" switches the keyboard and the answer follows. |
| E-3 | Dead keys say nothing appears yet, and a symbol no key types gets plain words. |
| E-5 | A pressed key lights up on the map. |

## 6. Build and budget

- `pnpm sync:layouts` downloads upstream sources into `.cache/` and writes `public/data/`. It fails if any file fails validation or if fewer than 100 layouts are produced.
- `pnpm build` runs the sync and then `tsc` + `vite build`. `pnpm build:app` skips the sync for local iteration.
- `pnpm check:budget` gzips (level 9) the entry JS and its static imports, the entry CSS, `layouts-index.json` and `symbols-index.json`, and fails above 120 KB.

## Changelog

- v0.1: initial freeze.
- v0.2: zero-input setup and passive learning (4.3), global key readout replaces the tester input, new tests U-PROF-0, U-LEARN-1, U-LEARN-2, E-0.
- v0.3: first-visit questions replace the silent guess (4.3); AltGr presses no longer poison passive learning; U-PROF-3 regression and key-question tests on the real dataset.
- v0.4 (2026-12-08): rewritten to match the app as shipped: no profiles, detection from the browser first (4.2), key questions only without a layout map (4.3), the unicode option carries only the code point, the indexes drop the derivable `file` and `cp` fields, and the test matrix lists the tests that exist.
