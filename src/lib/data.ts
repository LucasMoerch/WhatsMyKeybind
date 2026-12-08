// Fetches the generated JSON in public/data, validates it, and caches it per URL.
// A failed request is dropped from the cache so a retry really refetches.
import { LandmarksSchema, LayoutSchema, LayoutsIndexSchema, SymbolsIndexSchema } from '../domain/schemas';
import type { Landmarks, Layout, LayoutIndexEntry, LayoutsIndex, OS, SymbolsIndex } from '../domain/types';

const cache = new Map<string, Promise<unknown>>();

export function dataUrl(path: string): string {
  return `${import.meta.env.BASE_URL}data/${path}`;
}

export function clearDataCache(): void {
  cache.clear();
}

function load<T>(path: string, schema: { parse(v: unknown): T }): Promise<T> {
  const url = dataUrl(path);
  let p = cache.get(url) as Promise<T> | undefined;
  if (!p) {
    p = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
        return res.json() as Promise<unknown>;
      })
      .then((json) => schema.parse(json));
    p.catch(() => cache.delete(url));
    cache.set(url, p);
  }
  return p;
}

export const loadLayoutsIndex = (): Promise<LayoutsIndex> => load('layouts-index.json', LayoutsIndexSchema);
export const loadSymbolsIndex = (): Promise<SymbolsIndex> => load('symbols-index.json', SymbolsIndexSchema);
/** One file per computer: a visitor only ever needs the keyboards of their own. */
export const loadLandmarks = (os: OS): Promise<Landmarks> => load(`landmarks-${os}.json`, LandmarksSchema);
// The file name is always the id, so the index doesn't spend bytes repeating it.
export const loadLayout = (entry: LayoutIndexEntry): Promise<Layout> => load(`layouts/${entry.id}.json`, LayoutSchema);
