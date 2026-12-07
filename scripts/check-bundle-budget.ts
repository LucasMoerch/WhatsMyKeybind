// Measures what a first visit downloads before any per-layout file is fetched:
// the entry JS (plus any statically imported chunks), its CSS, and the two
// index files the app fetches on startup. Lazy chunks are not counted.
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

export const BUDGET_BYTES = 120 * 1024;

interface ManifestChunk {
  file: string;
  isEntry?: boolean;
  imports?: string[];
  css?: string[];
}

export interface BudgetReport {
  js: number;
  css: number;
  layoutsIndex: number;
  symbolsIndex: number;
  total: number;
  files: { file: string; gzip: number }[];
}

function gz(path: string): number {
  return gzipSync(readFileSync(path), { level: 9 }).length;
}

export function measure(distDir: string): BudgetReport {
  const manifestPath = join(distDir, '.vite', 'manifest.json');
  if (!existsSync(manifestPath)) throw new Error(`No Vite manifest at ${manifestPath}. Run the build first.`);
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as Record<string, ManifestChunk>;

  const entryKey = Object.keys(manifest).find((k) => manifest[k]?.isEntry);
  if (!entryKey) throw new Error('No entry chunk in the Vite manifest');

  // Walk static imports only; dynamic imports are lazy and stay out of the budget.
  const seen = new Set<string>();
  const jsFiles: string[] = [];
  const cssFiles = new Set<string>();
  const visit = (key: string) => {
    if (seen.has(key)) return;
    seen.add(key);
    const chunk = manifest[key];
    if (!chunk) return;
    jsFiles.push(chunk.file);
    chunk.css?.forEach((c) => cssFiles.add(c));
    chunk.imports?.forEach(visit);
  };
  visit(entryKey);

  const files: { file: string; gzip: number }[] = [];
  let js = 0;
  for (const f of jsFiles) {
    const size = gz(join(distDir, f));
    js += size;
    files.push({ file: f, gzip: size });
  }
  let css = 0;
  for (const f of cssFiles) {
    const size = gz(join(distDir, f));
    css += size;
    files.push({ file: f, gzip: size });
  }
  const layoutsIndex = gz(join(distDir, 'data', 'layouts-index.json'));
  const symbolsIndex = gz(join(distDir, 'data', 'symbols-index.json'));
  files.push({ file: 'data/layouts-index.json', gzip: layoutsIndex });
  files.push({ file: 'data/symbols-index.json', gzip: symbolsIndex });
  return { js, css, layoutsIndex, symbolsIndex, total: js + css + layoutsIndex + symbolsIndex, files };
}

const kb = (n: number) => `${(n / 1024).toFixed(2)} KB`;

// Compared as URLs so a path with spaces or a symlinked checkout still runs the check
// instead of quietly exiting 0.
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const dist = process.argv[2] ?? 'dist';
  const report = measure(dist);
  for (const f of report.files) console.log(`${kb(f.gzip).padStart(10)}  ${f.file}`);
  console.log(`JS ${kb(report.js)} | CSS ${kb(report.css)} | layouts-index ${kb(report.layoutsIndex)} | symbols-index ${kb(report.symbolsIndex)}`);
  console.log(`Total ${kb(report.total)} of ${kb(BUDGET_BYTES)} budget (gzip -9)`);
  // Not in the budget, which covers what every visit loads, but worth seeing grow:
  // a first desktop visit also fetches its computer's landmarks and the question chunk.
  for (const os of ['windows', 'macos', 'linux']) {
    const p = join(dist, 'data', `landmarks-${os}.json`);
    if (existsSync(p)) console.log(`  (first desktop visit also loads data/landmarks-${os}.json, ${kb(gz(p))})`);
  }
  if (report.total > BUDGET_BYTES) {
    console.error('Initial load budget exceeded');
    process.exit(1);
  }
}
