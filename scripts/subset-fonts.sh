#!/usr/bin/env bash
# Cuts the web fonts down to the characters and features the page uses. The
# Fontsource "latin" files carry hinting and OpenType features we never use, which
# roughly halves Caveat and Inter. IM Fell is mostly outline data, so it barely
# shrinks, but it goes through the same step to keep one source of truth.
#
# Needs fonttools with brotli (pip install fonttools brotli). The output is
# committed, so this only needs rerunning after a Fontsource update.
set -euo pipefail
cd "$(dirname "$0")/.."
src=node_modules/@fontsource
out=src/fonts
# Latin-1 plus the typographic punctuation, euro and trademark: what the map's
# keycaps and the symbol box can show. Keep in sync with unicode-range in src/fonts.css.
range='U+0020-007E,U+00A0-00FF,U+0131,U+0152-0153,U+02C6,U+02DA,U+02DC,U+2013-2014,U+2018-201E,U+2022,U+2026,U+2039-203A,U+20AC,U+2122'
for f in caveat/files/caveat-latin-700-normal im-fell-english/files/im-fell-english-latin-400-normal inter/files/inter-latin-400-normal inter/files/inter-latin-600-normal; do
  pyftsubset "$src/$f.woff2" --unicodes="$range" --flavor=woff2 --layout-features='kern,liga' \
    --no-hinting --desubroutinize --output-file="$out/$(basename "$f").woff2"
done
ls -l "$out"
