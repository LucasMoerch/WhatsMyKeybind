import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { BoardConfig } from '../domain/geometry';
import { inferSetup, learnLayout, shapeFromCode, type LearnResult, type TypedKey } from '../domain/inference';
import { createProfileStore, decodeHash, type ProfileInput } from '../domain/profileStore';
import { resolve } from '../domain/resolver';
import type { KeyboardProfile, Landmarks, Layer, Layout, LayoutsIndex, SymbolEntry } from '../domain/types';
import { loadLandmarks, loadLayout, loadLayoutsIndex, loadSymbolsIndex } from '../lib/data';
import { isOnboarded, isTouched, markOnboarded, markTouched } from '../lib/touched';
import { KeybindPanel } from './KeybindPanel';
import { KeyboardDiagram, type DiagramHighlight } from './KeyboardDiagram';
import { KeyReadout } from './KeyReadout';
import { SymbolSearch } from './SymbolSearch';
import { Button, OS_LABELS, Panel } from './ui';
import { useAsync } from './useAsync';
import { useKeyTracker } from './useKeyTracker';
import { useProfiles } from './useProfiles';

const SetupSheet = lazy(() => import('./SetupSheet'));
const CalibrationWizard = lazy(() => import('./CalibrationWizard'));
const ShareControls = lazy(() => import('./ShareControls'));
const Onboarding = lazy(() => import('./Onboarding'));

function useLayout(index: LayoutsIndex | undefined, id: string | undefined) {
  const entry = index?.find((l) => l.id === id);
  return useAsync<Layout>(entry ? entry.id : null, () => (entry ? loadLayout(entry) : Promise.reject(new Error('unknown layout'))));
}

function Loading({ what }: { what: string }) {
  return (
    <p role="status" className="text-sm text-ink-2">
      Loading {what}…
    </p>
  );
}

function LoadError({ what, onRetry }: { what: string; onRetry(): void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl border border-red-300 bg-red-50 p-3 text-sm text-red-900 dark:border-red-900 dark:bg-red-950 dark:text-red-100">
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

type Sheet = { kind: 'none' } | { kind: 'edit' } | { kind: 'new' } | { kind: 'calibrate' } | { kind: 'share' };
interface Notice {
  text: string;
  undo?: () => void;
}

export function App() {
  const [importNotice] = useState<string | null>(() => importFromHash());
  const layoutsIndex = useAsync('layouts-index', loadLayoutsIndex);
  const symbolsIndex = useAsync('symbols-index', loadSymbolsIndex);
  const { state, active, actions, recovered } = useProfiles(localStorage);
  const index = layoutsIndex.data;
  const osLayout = useLayout(index, active?.osLayoutId);
  const keycapLayout = useLayout(index, active?.keycapLayoutId);
  const languages = useMemo(() => (navigator.languages?.length ? navigator.languages : [navigator.language || 'en']), []);

  const [notice, setNotice] = useState<Notice | null>(importNotice ? { text: importNotice } : null);
  const [sheet, setSheet] = useState<Sheet>({ kind: 'none' });
  const [learned, setLearned] = useState<LearnResult | null>(null);
  const landmarksRef = useRef<Landmarks | null>(null);
  const typed = useRef<TypedKey[]>([]);

  // First visit asks three quick questions. Profiles made by the old silent guess
  // (one untouched "This computer") get asked too, since that guess could be wrong.
  const [onboard, setOnboard] = useState<{ id: string | null } | null>(() => {
    const only = state.profiles.length === 1 ? state.profiles[0] : undefined;
    if (only && only.name === 'This computer' && !isTouched(only.id) && !isOnboarded()) return { id: only.id };
    return null;
  });
  const showOnboarding = onboard !== null || state.profiles.length === 0;
  const finishOnboarding = (input: ProfileInput, answered: boolean) => {
    const target = onboard?.id ? state.profiles.find((p) => p.id === onboard.id) : undefined;
    const id = target ? target.id : actions.create(input).id;
    if (target) {
      actions.update(target.id, { ...input, name: target.name });
      actions.setActive(target.id);
    }
    if (answered) markTouched(id);
    markOnboarded();
    setOnboard(null);
    setLearned(null);
  };

  const nameOf = useCallback((id: string) => index?.find((l) => l.id === id)?.name ?? id, [index]);

  // Everything typed on the page doubles as calibration.
  const onKey = useCallback(
    (k: TypedKey) => {
      if (!active || showOnboarding) return;
      const shape = shapeFromCode(k.code);
      if (shape && shape !== active.physicalShape && !isTouched(active.id)) {
        const before = active.physicalShape;
        actions.update(active.id, { physicalShape: shape });
        setNotice({ text: `You pressed ${k.code}, so this is an ${shape.toUpperCase()} keyboard. Switched.`, undo: () => actions.update(active.id, { physicalShape: before }) });
      }
      typed.current = [...typed.current.slice(-40), k];
      const evaluate = (landmarks: Landmarks) => {
        const r = learnLayout(typed.current, landmarks, active.os, active.osLayoutId, languages);
        setLearned(r);
        const best = r.candidates[0];
        if (r.status === 'contradicted' && best && !isTouched(active.id)) {
          const before = { osLayoutId: active.osLayoutId, keycapLayoutId: active.keycapLayoutId };
          const followKeys = active.keycapLayoutId === active.osLayoutId;
          actions.update(active.id, { osLayoutId: best, ...(followKeys ? { keycapLayoutId: best } : {}) });
          typed.current = typed.current.slice(-1);
          setLearned({ status: 'confirmed', candidates: [best], evidence: 1 });
          setNotice({ text: `What you typed matches ${nameOf(best)}, so I switched to it.`, undo: () => { markTouched(active.id); actions.update(active.id, before); } });
        }
      };
      if (landmarksRef.current) evaluate(landmarksRef.current);
      else
        void loadLandmarks()
          .then((lm) => {
            landmarksRef.current = lm;
            evaluate(lm);
          })
          .catch(() => undefined);
    },
    [active, actions, languages, nameOf, showOnboarding],
  );
  const { pressed, last } = useKeyTracker(onKey);

  // Switching profiles starts the evidence over.
  const activeId = active?.id;
  const activeLayout = active?.osLayoutId;
  useEffect(() => {
    typed.current = [];
  }, [activeId, activeLayout]);

  const [symbol, setSymbol] = useState<SymbolEntry | null>(null);
  const [selectedOption, setSelectedOption] = useState(0);
  const [viewLayer, setViewLayer] = useState<Layer | null>(null);
  const [boardOverride, setBoardOverride] = useState<{ profileId: string | null; board: BoardConfig } | null>(null);

  const profileBoard: BoardConfig = active ? { os: active.os, shape: active.physicalShape, formFactor: active.formFactor } : { os: 'windows', shape: 'ansi', formFactor: 'tkl' };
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

  const optionIndex = result ? Math.min(selectedOption, result.options.length - 1) : 0;
  const option = result?.options[optionIndex];
  const highlight: DiagramHighlight = { pressed };
  let optionLayer: Layer = 'normal';
  if (option?.kind === 'direct') {
    highlight.target = option.stroke.code;
    highlight.modifiers = option.stroke.modifiers.map((m) => m.code);
    optionLayer = option.stroke.layer;
  } else if (option?.kind === 'deadKey') {
    highlight.steps = option.steps.map((s, i) => ({ code: s.code, n: i + 1 }));
    highlight.modifiers = option.steps.flatMap((s) => s.modifiers.map((m) => m.code));
    optionLayer = option.steps[0].layer;
  }
  // Show the layer the answer uses unless the user picked one.
  const layer: Layer = viewLayer ?? (optionLayer === 'caps' ? 'normal' : optionLayer);

  const editActive = (input: ProfileInput) => {
    if (!active) return;
    markTouched(active.id);
    actions.update(active.id, input);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:py-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="flex items-center gap-1 text-2xl font-black tracking-tight">
          <span>whats</span>
          <span className="cap cap-sm cap-target !min-w-0 !animate-none px-2 text-lg">my</span>
          <span>keybind</span>
          <span className="sr-only">WhatsMyKeybind</span>
        </h1>
        {state.profiles.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <div role="radiogroup" aria-label="Active keyboard" className="flex flex-wrap gap-1.5">
              {state.profiles.map((p) => (
                <button key={p.id} type="button" role="radio" aria-checked={p.id === active?.id} onClick={() => actions.setActive(p.id)} className="chip font-semibold" aria-pressed={p.id === active?.id}>
                  {p.name}
                </button>
              ))}
            </div>
            <Button variant="ghost" onClick={() => setSheet({ kind: 'new' })}>
              + Add keyboard
            </Button>
          </div>
        )}
      </header>

      <p className="max-w-2xl text-lg text-ink-2">
        Your keycaps say one thing, your OS types another. Pick a symbol and see exactly which keys to press on the keyboard in front of you.
      </p>

      {recovered && <p role="status" className="rounded-2xl bg-accent-soft p-3 text-sm">Your saved keyboards could not be read, so they were set aside and you are starting fresh.</p>}
      {layoutsIndex.status === 'error' && <LoadError what="the layout list" onRetry={layoutsIndex.retry} />}
      {symbolsIndex.status === 'error' && <LoadError what="the symbol list" onRetry={symbolsIndex.retry} />}

      {showOnboarding ? (
        index ? (
          <Suspense fallback={<Loading what="setup" />}>
            <Onboarding index={index} languages={languages} name={onboard?.id ? state.profiles.find((p) => p.id === onboard.id)?.name : undefined} onDone={finishOnboarding} />
          </Suspense>
        ) : (
          layoutsIndex.status !== 'error' && <Loading what="layouts" />
        )
      ) : (
        <>
      <Panel label="Search">
        {symbolsIndex.status === 'ready' ? <SymbolSearch index={symbolsIndex.data} onSelect={(s) => { setSymbol(s); setSelectedOption(0); setViewLayer(null); }} selected={symbol?.c ?? null} /> : symbolsIndex.status !== 'error' && <Loading what="symbols" />}
        {active && index && (
          <SetupLine
            profile={active}
            layoutName={nameOf(active.osLayoutId)}
            keycapName={active.keycapLayoutId === active.osLayoutId ? null : nameOf(active.keycapLayoutId)}
            learned={learned}
            notice={notice}
            onDismiss={() => setNotice(null)}
            onAdjust={() => setSheet(sheet.kind === 'edit' ? { kind: 'none' } : { kind: 'edit' })}
            onRedo={() => {
              setSheet({ kind: 'none' });
              setOnboard({ id: active.id });
            }}
            answered={isTouched(active.id)}
            onSwitch={(id) => editActive({ ...active, osLayoutId: id, keycapLayoutId: active.keycapLayoutId === active.osLayoutId ? id : active.keycapLayoutId })}
            nameOf={nameOf}
          />
        )}
      </Panel>

      {index && sheet.kind !== 'none' && (
        <Panel label="Setup">
          <Suspense fallback={<Loading what="settings" />}>
            {sheet.kind === 'new' && (
              <SetupSheet
                mode="new"
                layouts={index}
                initial={{ ...(active ?? inferSetup({ userAgent: navigator.userAgent, languages, index })), name: `Keyboard ${state.profiles.length + 1}` }}
                onClose={() => setSheet({ kind: 'none' })}
                onChange={(input) => {
                  const p = actions.create(input);
                  markTouched(p.id);
                  setSheet({ kind: 'none' });
                }}
              />
            )}
            {sheet.kind === 'edit' && active && (
              <SetupSheet
                key={active.id}
                mode="edit"
                layouts={index}
                initial={active}
                onClose={() => setSheet({ kind: 'none' })}
                onChange={editActive}
                onCalibrate={() => setSheet({ kind: 'calibrate' })}
                onDuplicate={() => {
                  actions.duplicate(active.id);
                  setSheet({ kind: 'none' });
                }}
                onDelete={() => {
                  actions.remove(active.id);
                  setSheet({ kind: 'none' });
                }}
              />
            )}
            {sheet.kind === 'calibrate' && active && (
              <CalibrationWizard
                os={active.os}
                expectedShape={active.physicalShape}
                layouts={index}
                onClose={() => setSheet({ kind: 'none' })}
                onApply={(r) => {
                  editActive({ ...active, ...r, keycapLayoutId: active.keycapLayoutId === active.osLayoutId ? r.osLayoutId : active.keycapLayoutId });
                  setSheet({ kind: 'none' });
                }}
              />
            )}
            {sheet.kind === 'share' && <ShareControls state={state} onImport={actions.importState} />}
          </Suspense>
        </Panel>
      )}

      {active && (osLayout.status === 'error' || keycapLayout.status === 'error') && (
        <LoadError
          what={`the layouts for ${active.name}`}
          onRetry={() => {
            if (osLayout.status === 'error') osLayout.retry();
            if (keycapLayout.status === 'error') keycapLayout.retry();
          }}
        />
      )}

      {active && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <Panel label="Answer">
            {symbol && result ? (
              <KeybindPanel symbol={symbol} result={result} selected={optionIndex} onSelect={(i) => { setSelectedOption(i); setViewLayer(null); }} />
            ) : (
              <div className="grid h-full min-h-48 place-items-center text-center text-ink-2">
                <p>
                  Pick a symbol above.
                  <br />
                  The keys to press show up here and light up on your keyboard.
                </p>
              </div>
            )}
          </Panel>
          <Panel label="Keyboard" className="space-y-5">
            <KeyboardDiagram
              board={board}
              onBoardChange={(b) => setBoardOverride({ profileId: active.id, board: b })}
              keycapLayout={keycapLayout.status === 'ready' ? keycapLayout.data : null}
              osLayout={osLayout.status === 'ready' ? osLayout.data : null}
              profile={active}
              layer={layer}
              onLayerChange={setViewLayer}
              highlight={highlight}
            />
            <KeyReadout last={last} />
          </Panel>
        </div>
      )}

        </>
      )}

      <footer className="flex flex-wrap items-center justify-between gap-3 text-sm text-ink-2">
        <span>Layouts from Unicode CLDR and xkeyboard-config. Nothing leaves your browser.</span>
        {!showOnboarding && (
          <Button variant="ghost" onClick={() => setSheet({ kind: 'share' })}>
            Share or back up keyboards
          </Button>
        )}
      </footer>
    </div>
  );
}

interface SetupLineProps {
  profile: KeyboardProfile;
  layoutName: string;
  keycapName: string | null;
  learned: LearnResult | null;
  notice: Notice | null;
  onDismiss(): void;
  onAdjust(): void;
  onSwitch(id: string): void;
  onRedo(): void;
  answered: boolean;
  nameOf(id: string): string;
}

function SetupLine({ profile, layoutName, keycapName, learned, notice, onDismiss, onAdjust, onSwitch, onRedo, answered, nameOf }: SetupLineProps) {
  const facts = [OS_LABELS[profile.os], layoutName, keycapName ? `${keycapName} keycaps` : null, profile.physicalShape.toUpperCase(), profile.formFactor === '60' ? '60%' : 'TKL'].filter(Boolean);
  const suggestion = learned?.status === 'contradicted' ? learned.candidates[0] : undefined;
  return (
    <div className="mt-5 space-y-2 border-t border-dashed border-line pt-4 text-sm">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="text-ink-2">Typing on</span>
        <button type="button" onClick={onAdjust} className="group flex flex-wrap items-center gap-1.5 text-left" aria-label={`Adjust ${profile.name}`}>
          <b>{profile.name}</b>
          {facts.map((f) => (
            <span key={f} className="rounded-md bg-paper-2 px-1.5 py-0.5 text-xs font-semibold">
              {f}
            </span>
          ))}
          <span className="text-xs font-semibold text-accent underline-offset-2 group-hover:underline">Adjust</span>
        </button>
        <button type="button" onClick={onRedo} className="text-xs font-semibold text-ink-2 underline-offset-2 hover:text-ink hover:underline">
          Ask me again
        </button>
      </div>
      <p className="text-ink-2" data-testid="layout-status">
        {learned?.status === 'confirmed'
          ? 'Layout confirmed by what you typed.'
          : suggestion
            ? null
            : answered
              ? 'Set up from your answers.'
              : 'Guessed from your browser. Type anything here, or press the key right of L, and I will check it.'}
        {suggestion && (
          <span>
            What you typed does not match {layoutName}. It looks like {nameOf(suggestion)}.{' '}
            <button type="button" className="font-semibold text-accent underline" onClick={() => onSwitch(suggestion)}>
              Switch to {nameOf(suggestion)}
            </button>
          </span>
        )}
      </p>
      {notice && (
        <p role="status" className="flex flex-wrap items-center gap-2 rounded-xl bg-accent-soft px-3 py-2">
          {notice.text}
          {notice.undo && (
            <button
              type="button"
              className="font-semibold underline"
              onClick={() => {
                notice.undo?.();
                onDismiss();
              }}
            >
              Undo
            </button>
          )}
          <button type="button" className="ml-auto text-ink-2" onClick={onDismiss} aria-label="Dismiss">
            Close
          </button>
        </p>
      )}
    </div>
  );
}
