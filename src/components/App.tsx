import { lazy, Suspense, useMemo, useState } from 'react';
import type { BoardConfig } from '../domain/geometry';
import { createProfileStore, decodeHash } from '../domain/profileStore';
import { resolve } from '../domain/resolver';
import type { Layer, Layout, LayoutsIndex, SymbolEntry } from '../domain/types';
import { loadLayout, loadLayoutsIndex, loadSymbolsIndex } from '../lib/data';
import { KeybindPanel } from './KeybindPanel';
import { KeyboardDiagram, type DiagramHighlight } from './KeyboardDiagram';
import { KeystrokeTester } from './KeystrokeTester';
import { ProfileManager } from './ProfileManager';
import { ShareControls } from './ShareControls';
import { SymbolSearch } from './SymbolSearch';
import { Button, Card } from './ui';
import { useAsync } from './useAsync';
import { useProfiles } from './useProfiles';

const CalibrationWizard = lazy(() => import('./CalibrationWizard'));

function useLayout(index: LayoutsIndex | undefined, id: string | undefined) {
  const entry = index?.find((l) => l.id === id);
  return useAsync<Layout>(entry ? entry.id : null, () => (entry ? loadLayout(entry) : Promise.reject(new Error('unknown layout'))));
}

function Loading({ what }: { what: string }) {
  return (
    <p role="status" className="text-sm text-slate-500">
      Loading {what}…
    </p>
  );
}

function LoadError({ what, onRetry }: { what: string; onRetry(): void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-2 rounded-md bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950 dark:text-rose-200">
      Could not load {what}. Check your connection and try again.
      <Button onClick={onRetry}>Retry</Button>
    </div>
  );
}

function importFromHash(): string | null {
  if (!location.hash.startsWith('#s=')) return null;
  const incoming = decodeHash(location.hash);
  history.replaceState(null, '', location.pathname + location.search);
  if (!incoming) return 'The share link was damaged or from an incompatible version, so nothing was imported.';
  createProfileStore(localStorage).importState(incoming);
  return `Imported ${incoming.profiles.length} profile(s) from the link.`;
}

export function App() {
  const layoutsIndex = useAsync('layouts-index', loadLayoutsIndex);
  const symbolsIndex = useAsync('symbols-index', loadSymbolsIndex);
  // Profiles shared through a #s=... link are merged into storage before the
  // profile hook reads it, then the hash is cleared so a reload does not re-import.
  const [importNotice] = useState<string | null>(() => importFromHash());
  const { state, active, actions, recovered } = useProfiles(localStorage);

  const index = layoutsIndex.data;
  const osLayout = useLayout(index, active?.osLayoutId);
  const keycapLayout = useLayout(index, active?.keycapLayoutId);

  const [symbol, setSymbol] = useState<SymbolEntry | null>(null);
  const [selectedOption, setSelectedOption] = useState(0);
  const [pressed, setPressed] = useState<string[]>([]);
  const [viewLayer, setViewLayer] = useState<Layer>('normal');
  const [boardOverride, setBoardOverride] = useState<{ profileId: string | null; board: BoardConfig } | null>(null);
  const [calibrating, setCalibrating] = useState(false);

  const profileBoard: BoardConfig = active
    ? { os: active.os, shape: active.physicalShape, formFactor: active.formFactor }
    : { os: 'windows', shape: 'ansi', formFactor: 'tkl' };
  // A manual diagram toggle only sticks while the same profile is active.
  const board = boardOverride && boardOverride.profileId === (active?.id ?? null) ? boardOverride.board : profileBoard;

  const result = useMemo(() => {
    if (!symbol || !active || osLayout.status !== 'ready') return null;
    return resolve(symbol.c, {
      profile: active,
      osLayout: osLayout.data,
      keycapLayout: keycapLayout.status === 'ready' ? keycapLayout.data : null,
      name: symbol.n.startsWith('U+') ? undefined : symbol.n,
    });
  }, [symbol, active, osLayout, keycapLayout]);

  const option = result?.options[Math.min(selectedOption, result.options.length - 1)];
  const highlight: DiagramHighlight = { pressed };
  if (option?.kind === 'direct') {
    highlight.target = option.stroke.code;
    highlight.modifiers = option.stroke.modifiers.map((m) => m.code);
  } else if (option?.kind === 'deadKey') {
    highlight.steps = option.steps.map((s, i) => ({ code: s.code, n: i + 1 }));
    highlight.modifiers = option.steps.flatMap((s) => s.modifiers.map((m) => m.code));
  }

  const pickOption = (i: number) => {
    setSelectedOption(i);
    const o = result?.options[i];
    if (o?.kind === 'direct') setViewLayer(o.stroke.layer === 'caps' ? 'normal' : o.stroke.layer);
    else if (o?.kind === 'deadKey') setViewLayer(o.steps[0].layer === 'caps' ? 'normal' : o.steps[0].layer);
  };

  const pickSymbol = (s: SymbolEntry) => {
    setSymbol(s);
    setSelectedOption(0);
    if (!active || osLayout.status !== 'ready') return;
    const r = resolve(s.c, { profile: active, osLayout: osLayout.data });
    const first = r.options[0];
    if (first?.kind === 'direct') setViewLayer(first.stroke.layer === 'caps' ? 'normal' : first.stroke.layer);
    else if (first?.kind === 'deadKey') setViewLayer(first.steps[0].layer === 'caps' ? 'normal' : first.steps[0].layer);
    else setViewLayer('normal');
  };

  return (
    <div className="mx-auto max-w-6xl space-y-4 p-4">
      <header>
        <h1 className="text-2xl font-semibold">WhatsMyKeybind</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Find the exact keys for any symbol, on the keyboard you are actually holding, with the layout your OS is actually using.
        </p>
      </header>

      {importNotice && (
        <p role="status" className="rounded-md bg-sky-50 p-2 text-sm dark:bg-sky-950">
          {importNotice}
        </p>
      )}

      <Card title="Your keyboards" id="keyboards-heading">
        {layoutsIndex.status === 'error' && <LoadError what="the layout list" onRetry={layoutsIndex.retry} />}
        {(layoutsIndex.status === 'loading' || layoutsIndex.status === 'idle') && <Loading what="layouts" />}
        {index && (
          <div className="space-y-3">
            <ProfileManager layouts={index} state={state} active={active} actions={actions} recovered={recovered} />
            <div className="flex flex-wrap items-start gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
              <Button onClick={() => setCalibrating((c) => !c)} disabled={!active}>
                {calibrating ? 'Hide calibration' : 'Calibrate this keyboard'}
              </Button>
              <ShareControls state={state} onImport={actions.importState} />
            </div>
            {calibrating && active && (
              <Suspense fallback={<Loading what="calibration" />}>
                <CalibrationWizard
                  os={active.os}
                  expectedShape={active.physicalShape}
                  layouts={index}
                  onClose={() => setCalibrating(false)}
                  onApply={(r) => {
                    actions.update(active.id, r);
                    setCalibrating(false);
                  }}
                />
              </Suspense>
            )}
          </div>
        )}
      </Card>

      {active && (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <Card title="Find a keybind" id="search-heading">
            {symbolsIndex.status === 'error' && <LoadError what="the symbol list" onRetry={symbolsIndex.retry} />}
            {symbolsIndex.status === 'ready' && <SymbolSearch index={symbolsIndex.data} onSelect={pickSymbol} selected={symbol?.c ?? null} />}
            {(osLayout.status === 'error' || keycapLayout.status === 'error') && (
              <LoadError
                what={`the layouts for ${active.name}`}
                onRetry={() => {
                  if (osLayout.status === 'error') osLayout.retry();
                  if (keycapLayout.status === 'error') keycapLayout.retry();
                }}
              />
            )}
            {osLayout.status === 'loading' && <Loading what="your layout" />}
            {symbol && result && (
              <div className="mt-4">
                <KeybindPanel symbol={symbol} result={result} selected={Math.min(selectedOption, result.options.length - 1)} onSelect={pickOption} />
              </div>
            )}
          </Card>
          <Card title="Keyboard" id="diagram-heading">
            <div className="space-y-4">
              <KeyboardDiagram
                board={board}
                onBoardChange={(b) => setBoardOverride({ profileId: active.id, board: b })}
                keycapLayout={keycapLayout.status === 'ready' ? keycapLayout.data : null}
                osLayout={osLayout.status === 'ready' ? osLayout.data : null}
                profile={active}
                layer={viewLayer}
                onLayerChange={setViewLayer}
                highlight={highlight}
              />
              <KeystrokeTester onPressedChange={setPressed} />
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
