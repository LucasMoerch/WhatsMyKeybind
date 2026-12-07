import { buildLandmarks } from '../../src/domain/landmarks';
import type { LayoutsIndex, SymbolsIndex } from '../../src/domain/types';
import { layout } from '../helpers';

export const LAYOUT_IDS = ['macos-da', 'macos-en', 'windows-da', 'windows-en', 'windows-en-extended', 'linux-dk', 'linux-us'];

export const layoutsIndex: LayoutsIndex = LAYOUT_IDS.map((id) => {
  const l = layout(id);
  return {
    id,
    os: l.os,
    name: l.name,
    locale: l.locale,
    region: null,
    defaultShape: id.includes('-en') || id === 'linux-us' ? 'ansi' : 'iso',
    file: `layouts/${id}.json`,
  };
});

export const symbolsIndex: SymbolsIndex = [
  { c: '@', cp: '0040', n: 'COMMERCIAL AT', a: ['at', 'at sign', 'snabel-a'], g: ['punctuation'] },
  { c: '{', cp: '007B', n: 'LEFT CURLY BRACKET', a: ['curly brace'], g: ['brackets'] },
  { c: 'ê', cp: '00EA', n: 'LATIN SMALL LETTER E WITH CIRCUMFLEX', a: [], g: ['accented'] },
  { c: '✓', cp: '2713', n: 'CHECK MARK', a: ['check'], g: [] },
];

/** fetch stub that serves the fixture data; `fail` makes matching URLs fail. */
export function fixtureFetch(fail: (url: string) => boolean = () => false) {
  return async (input: RequestInfo | URL): Promise<Response> => {
    const url = String(input);
    if (fail(url)) return new Response('nope', { status: 500 });
    if (url.endsWith('data/layouts-index.json')) return Response.json(layoutsIndex);
    if (url.endsWith('data/symbols-index.json')) return Response.json(symbolsIndex);
    const lm = /data\/landmarks-(\w+)\.json$/.exec(url);
    if (lm?.[1]) return Response.json(buildLandmarks(LAYOUT_IDS.filter((id) => id.startsWith(`${lm[1]}-`)).map(layout)));
    const m = /data\/layouts\/([a-z0-9-]+)\.json$/.exec(url);
    if (m?.[1]) return Response.json(layout(m[1]));
    return new Response('not found', { status: 404 });
  };
}
