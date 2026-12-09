import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { inferLayoutId, inferOs, learnLayout, shapeFromCode, type LearnResult, type TypedKey } from '../domain/inference';
import { COMPUTER, plainName, sameOn, shapeOf } from '../domain/plain';
import { codeAt } from '../domain/geometry';
import { resolve } from '../domain/resolver';
import { mapKeys, stepsFor } from '../domain/steps';
import { searchSymbols } from '../domain/symbols';
import type { KeyboardProfile, Landmarks, Layout, LayoutsIndex, OS, SymbolEntry } from '../domain/types';
import { loadLandmarks, loadLayout, loadLayoutsIndex, loadSymbolsIndex } from '../lib/data';
import { recall, remember, type Detected } from '../lib/remember';
import { LanguageSelect } from './LanguageSelect';
import { CopyButton } from './CopyButton';
import { OtherWays } from './OtherWays';
import { EnterQuestion, ShiftQuestion } from './EnterPicture';
import { SymbolButton, SymbolShelf } from './SymbolShelf';
import { TreasureMap } from './TreasureMap';
import { useAsync } from './useAsync';
import { useKeyTracker } from './useKeyTracker';

const Onboarding = lazy(() => import('./Onboarding'));
const Chooser = lazy(() => import('./Chooser'));

const INTER = 'font-ui';
const CAVEAT = 'font-hand font-bold';

function useLayout(index: LayoutsIndex | undefined, id: string | undefined) {
  const entry = index?.find((l) => l.id === id);
  return useAsync<Layout>(entry ? entry.id : null, () => (entry ? loadLayout(entry) : Promise.reject(new Error('unknown layout'))));
}

function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia?.(query);
      mq?.addEventListener('change', cb);
      return () => mq?.removeEventListener('change', cb);
    },
    () => window.matchMedia?.(query).matches ?? false,
  );
}

// Phone layout: one narrow column.
const PHONE = '(max-width: 759px)';
// The legend sits beside the map only where the map still gets about 650 px; any
// narrower and the key names shrink below what can be read, so it goes on top.
const SIDE = '(min-width: 1200px)';
// A touch screen with no mouse has no keyboard to ask about either, whatever its width.
const TOUCH = '(hover: none) and (pointer: coarse)';
// Under this the map is too narrow for key names, so it shows only the marks.
const TINY = '(max-width: 479px)';

function Status({ children }: { children: React.ReactNode }) {
  return (
    <p role="status" className={`${INTER} text-sm`}>
      {children}
    </p>
  );
}

function LoadError({ what, onRetry }: { what: string; onRetry(): void }) {
  return (
    <div role="alert" className={`${INTER} flex flex-wrap items-center gap-3 border-2 border-mark p-3 text-sm`}>
      Could not load {what}. Check your connection and try again.
      <button type="button" className="font-semibold underline" onClick={onRetry}>
        Retry
      </button>
    </div>
  );
}

interface Notice {
  text: string;
  undo?: () => void;
}

/** The resolver speaks in profiles; there is only ever this one. */
const asProfile = (d: Detected): KeyboardProfile => ({
  id: 'this',
  name: 'This computer',
  os: d.os,
  physicalShape: d.shape,
  formFactor: 'tkl',
  keycapLayoutId: d.layoutId,
  osLayoutId: d.layoutId,
  modifierSwaps: {},
});

/** One typed character is the symbol itself; a word ("euro", "snabel") is looked up by name. */
function pick(index: SymbolEntry[] | undefined, query: string): { symbol: SymbolEntry | null; others: SymbolEntry[] } {
  const q = query.trim().normalize('NFC');
  if (!q || !index) return { symbol: null, others: [] };
  const found = searchSymbols(index, q, 6);
  return { symbol: found[0] ?? null, others: Array.from(q).length === 1 ? [] : found.slice(1) };
}

/**
 * A landing page about one keyboard and symbol, such as "@ on a German keyboard".
 * The page shows that keyboard straight away instead of detecting the visitor's,
 * because that is what they searched for. Picking another map ends it.
 */
export interface PageSeed {
  q: string;
  ids: Partial<Record<OS, string>>;
}

const OSES: readonly OS[] = ['windows', 'macos', 'linux'];

export function App({ page }: { page?: PageSeed } = {}) {
  const layoutsIndex = useAsync('layouts-index', loadLayoutsIndex);
  const symbolsIndex = useAsync('symbols-index', loadSymbolsIndex);
  const index = layoutsIndex.data;
  const languages = useMemo(() => (navigator.languages?.length ? navigator.languages : [navigator.language || 'en']), []);
  const phone = useMedia(PHONE);
  const side = useMedia(SIDE);
  const tiny = useMedia(TINY);
  // No keyboard to detect: a phone, or a tablet or landscape phone wider than one.
  const handheld = useMedia(TOUCH) || phone;

  const [stored, setDetectedState] = useState<Detected | null>(recall);
  // A layout kept from earlier in the visit may be gone after a deploy (renamed or
  // dropped). Without this the map would say "Unrolling the map" for ever.
  const detected = stored && index && !index.some((l) => l.id === stored.layoutId) ? null : stored;
  const [recheck, setRecheck] = useState(false);
  const [choosing, setChoosing] = useState(false);
  // A symbol page with no keyboard of its own still finds out the visitor's.
  const [onPage, setOnPage] = useState(() => !!page && Object.values(page.ids).some(Boolean));
  // Their own computer when the page covers it, otherwise the first one it does.
  const [pageOs] = useState<OS | undefined>(() => {
    const os = inferOs(navigator.userAgent);
    return page?.ids[os] ? os : OSES.find((o) => page?.ids[o]);
  });
  const setDetected = useCallback((d: Detected) => {
    remember(d);
    setDetectedState(d);
  }, []);

  // A phone has no keyboard of its own to detect, and its owner usually wants the
  // keys for their computer. So it never guesses Android or iOS: it starts on the
  // most common computer with the browser's language, and shows the pickers.
  const current: Detected | null = useMemo(() => {
    const pageLayout = pageOs && page?.ids[pageOs];
    if (onPage && pageOs && pageLayout && index) {
      return { os: pageOs, layoutId: pageLayout, shape: shapeOf(index, pageLayout), how: 'language', shapeAssumed: true };
    }
    if (detected) return detected;
    if (!handheld || !index) return null;
    const layoutId = inferLayoutId('windows', languages, index);
    return { os: 'windows', layoutId, shape: shapeOf(index, layoutId), how: 'language', shapeAssumed: true };
  }, [detected, handheld, index, languages, onPage, page, pageOs]);

  const profile = useMemo(() => (current ? asProfile(current) : null), [current]);
  const layout = useLayout(index, current?.layoutId);
  const keys = useMemo(() => (current ? mapKeys({ os: current.os, shape: current.shape, wideEnter: current.wideEnter }) : []), [current]);

  const [notice, setNotice] = useState<Notice | null>(null);
  const [learned, setLearned] = useState<LearnResult | null>(null);
  const landmarksRef = useRef<{ os: OS; lm: Landmarks } | null>(null);
  // Offline or a missing file: checking what is typed is a nice extra, so after one
  // failure it is not tried again this visit, rather than on every key press.
  const landmarksFailed = useRef(false);
  const typed = useRef<TypedKey[]>([]);
  const nameOf = useCallback((id: string) => (index ? plainName(id, index) : id), [index]);

  // Everything typed on the page doubles as a check on what we detected.
  const onKey = useCallback(
    (k: TypedKey) => {
      if (!detected || onPage || choosing || recheck) return;
      const layoutShape = index?.find((l) => l.id === detected.layoutId)?.defaultShape ?? detected.shape;
      const shape = shapeFromCode(k.code, layoutShape, detected.shape);
      // Built up here so a layout switch below keeps a shape learned from this same press.
      let next = detected;
      // Found out while they were using the page, so don't stop them to ask about Enter.
      if (shape && (detected.shapeAssumed || shape !== detected.shape)) {
        next = { ...detected, shape, shapeAssumed: false, wideEnter: detected.wideEnter ?? false };
        setDetected(next);
      }
      typed.current = [...typed.current.slice(-40), k];
      const evaluate = (landmarks: Landmarks) => {
        const r = learnLayout(typed.current, landmarks, next.os, next.layoutId, languages);
        setLearned(r);
        const best = r.candidates[0];
        // Only overrule a guess. What the browser or the person said is only questioned.
        if (r.status === 'contradicted' && best && next.how === 'language') {
          const before = detected;
          setDetected({ ...next, layoutId: best, how: 'keys' });
          typed.current = typed.current.slice(-1);
          setLearned({ status: 'confirmed', candidates: [best], evidence: 1 });
          setNotice({ text: `What you typed matches a ${nameOf(best)} keyboard, so I switched to it.`, undo: () => setDetected({ ...before, how: 'you' }) });
        }
      };
      const os = next.os;
      if (landmarksRef.current?.os === os) evaluate(landmarksRef.current.lm);
      else if (!landmarksFailed.current)
        void loadLandmarks(os)
          .then((lm) => {
            landmarksRef.current = { os, lm };
            evaluate(lm);
          })
          .catch(() => {
            landmarksFailed.current = true;
          });
    },
    [detected, index, onPage, choosing, recheck, languages, nameOf, setDetected],
  );
  const { pressed } = useKeyTracker(onKey);

  const [query, setQuery] = useState(page?.q ?? '');
  const legendRef = useRef<HTMLElement>(null);
  const tryRef = useRef<HTMLInputElement>(null);
  const focusTry = useRef(false);
  // What was typed in the try field, and for which symbol; a new symbol starts it empty.
  const [tryText, setTryText] = useState({ c: '', text: '' });
  const pickSymbol = (c: string) => {
    setQuery(c);
    // Picked with a click, so the hands are free: put the cursor where they can try it.
    focusTry.current = true;
  };
  const { symbol, others } = useMemo(() => pick(symbolsIndex.data, query), [symbolsIndex.data, query]);
  useEffect(() => {
    if (!focusTry.current || !tryRef.current) return;
    focusTry.current = false;
    tryRef.current.focus({ preventScroll: true });
    // The answer is in the legend, which may be scrolled away on a small screen.
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    legendRef.current?.scrollIntoView?.({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
  });
  const tried = symbol && tryText.c === symbol.c ? tryText.text : '';
  const found = !!symbol && tried.includes(symbol.c);

  const result = useMemo(() => {
    if (!symbol || !profile || layout.status !== 'ready') return null;
    return resolve(symbol.c, { profile, osLayout: layout.data, keycapLayout: layout.data, name: symbol.n.startsWith('U+') ? undefined : symbol.n });
  }, [symbol, profile, layout]);
  const best = result?.options[0];
  const steps = useMemo(() => {
    const out = stepsFor(best, keys);
    // This key moves between keyboards that are otherwise the same, so say where else to look.
    const moves = current?.shape === 'iso' && !current.wideEnter;
    return out?.map((s) => (moves && s.code === 'Backslash' ? { ...s, hint: `${s.hint}. On some keyboards it sits between Backspace and Enter instead` } : s));
  }, [best, keys, current]);
  const marks = steps?.map((s, i) => ({ code: s.code, n: i + 1 })) ?? [];
  // ANSI boards (long left Shift, common at work and on US-made laptops) have no key
  // between Shift and Z. Nothing in the browser can tell us it is missing, so when an
  // answer leans on that key we ask, right there, instead of sending someone to look
  // for it. A Mac reports that key under another code (see codeAt), hence the lookup.
  const leftOfZ = current ? codeAt('B00', current.os, current.shape) : undefined;
  const usesIsoKey = !!steps?.some((s) => s.code === leftOfZ);
  // What an ANSI board loses. On a Mac that is the ISO top-left key's symbols, since
  // its own top-left key takes over the left-of-Z ones, so only the wording differs.
  const lacksIsoKey = !!result?.unreachable.some((u) => u.code === 'IntlBackslash');
  const setShape = (shape: 'iso' | 'ansi') => {
    if (!current) return;
    const next: Detected = { ...current, shape, shapeAssumed: false };
    if (onPage) choose(next);
    else setDetected(next);
  };

  const choose = (d: Detected) => {
    setOnPage(false);
    // An Undo left over from an automatic switch would undo this choice instead.
    setNotice(null);
    // Picking a language says nothing about ISO or ANSI, so unless a key press showed
    // the shape it follows the layout, and a later ISO key press can still correct it.
    const assumed = d.shapeAssumed !== false;
    setDetected({ ...d, shape: assumed && index ? shapeOf(index, d.layoutId) : d.shape, how: 'you', shapeAssumed: assumed });
    setLearned(null);
    typed.current = [];
  };
  const suggestion = learned?.status === 'contradicted' ? learned.candidates[0] : undefined;
  const detecting = !onPage && !handheld && (!detected || recheck);
  const askEnter = !onPage && !handheld && !!detected && detected.shape === 'iso' && detected.wideEnter === undefined;
  // A one-row Enter is on nearly every ANSI board and a few ISO ones, so only then is
  // the left end worth a look. A tall Enter always comes with the key left of Z.
  const askShift = !onPage && !handheld && !!detected && detected.shape === 'iso' && detected.wideEnter === true && detected.shapeAssumed !== false;
  const where = current && index ? `${nameOf(current.layoutId)} keyboard on ${COMPUTER[current.os]}.` : '';

  const legend = current && (
    <aside
      ref={legendRef}
      aria-label="Legend"
      className={`relative z-10 flex shrink-0 flex-col gap-5 border-2 border-ink bg-legend ${phone ? 'p-5' : side ? 'w-[340px] -rotate-1 p-7' : 'w-full max-w-[560px] -rotate-1 p-7'}`}
    >
      {/* A real box with a hint inside: as a bare line it was not clear you could type there. */}
      <label className="flex flex-col gap-1.5">
        <span className={`${CAVEAT} text-[30px] leading-none`}>Seeking:</span>
        <input
          type="search"
          aria-label="Find a symbol"
          placeholder="Type or paste a symbol"
          value={query}
          autoFocus={!handheld}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => setQuery(e.target.value)}
          className={`${CAVEAT} h-[72px] w-full min-w-0 cursor-text rounded-[8px_12px_9px_11px] border-2 border-dashed border-ink bg-hi px-3 outline-none placeholder:font-ui placeholder:text-base placeholder:font-normal placeholder:text-faint focus:border-solid focus:border-mark focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-mark)_20%,transparent)] ${Array.from(query).length > 1 ? 'text-3xl' : 'text-[56px] leading-none'}`}
        />
      </label>
      {others.length > 0 && (
        <div className={`${INTER} -mt-2 flex flex-wrap items-center gap-2 text-sm`}>
          <span>Or:</span>
          {others.map((o) => (
            <SymbolButton key={o.c} c={o.c} on={false} onPick={pickSymbol} label={`${o.c} ${o.n}`} />
          ))}
        </div>
      )}
      {layout.status === 'error' ? (
        <LoadError what="your keyboard" onRetry={layout.retry} />
      ) : !symbol ? (
        <p className={`${INTER} text-base`}>Type a symbol to find it on the map.</p>
      ) : layout.status !== 'ready' ? (
        <Status>Unrolling the map…</Status>
      ) : steps ? (
        <ol aria-label={`How to type ${symbol.c}`} className="m-0 flex list-none flex-col gap-5 p-0">
          {steps.map((s, i) => (
            <li key={i} className="flex items-start gap-3.5">
              <span className={`${CAVEAT} text-[40px] leading-none text-mark`} aria-hidden="true">
                {i + 1}
              </span>
              <span className="flex flex-col gap-1">
                <span className={phone ? 'text-2xl' : 'text-[28px]'}>
                  {s.verb} <strong>{s.label}</strong>
                </span>
                <span className={`${INTER} text-sm`}>{s.hint}</span>
              </span>
            </li>
          ))}
        </ol>
      ) : (
        best?.kind === 'unicode' && current && <OtherWays char={symbol.c} os={current.os} name={symbol.n} missingIsoKey={lacksIsoKey && current.os !== 'macos'} />
      )}
      {current && current.shape === 'iso' && current.shapeAssumed !== false && usesIsoKey && (
        <p className={`${INTER} m-0 text-sm`}>
          No key between left Shift and Z?{' '}
          <button type="button" className="font-semibold underline" onClick={() => setShape('ansi')}>
            Mine has none
          </button>
        </p>
      )}
      {current && current.shape === 'ansi' && lacksIsoKey && index && shapeOf(index, current.layoutId) === 'iso' && (
        <p className={`${INTER} m-0 text-sm`}>
          Is there a key between your left Shift and Z?{' '}
          <button type="button" className="font-semibold underline" onClick={() => setShape('iso')}>
            Yes, there is
          </button>
        </p>
      )}
      {symbol && <CopyButton char={symbol.c} />}
      {symbol && layout.status === 'ready' && (
        <div className={`${INTER} flex flex-wrap items-center gap-2 text-sm`}>
          <label htmlFor="try-it">Try it here:</label>
          <input
            id="try-it"
            ref={tryRef}
            value={tried}
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => setTryText({ c: symbol.c, text: e.target.value })}
            className={`w-24 rounded-md border-2 bg-hi px-2 py-1 font-fell text-xl outline-none ${found ? 'border-mark' : 'border-ink'}`}
          />
          <span role="status" className={`${CAVEAT} text-2xl text-mark`}>
            {found ? 'Found it!' : ''}
          </span>
        </div>
      )}
      {(suggestion || notice) && (
        <div className={`${INTER} space-y-2 text-sm`}>
          {suggestion && (
            <p>
              What you typed looks like a {nameOf(suggestion)} keyboard.{' '}
              <button type="button" className="font-semibold underline" onClick={() => choose({ ...current, layoutId: suggestion })}>
                Use that map
              </button>
            </p>
          )}
          {notice && (
            <p role="status">
              {notice.text}{' '}
              {notice.undo && (
                <button
                  type="button"
                  className="font-semibold underline"
                  onClick={() => {
                    notice.undo?.();
                    setNotice(null);
                  }}
                >
                  Undo
                </button>
              )}
            </p>
          )}
        </div>
      )}
      {!phone && (
        <p className={`${INTER} m-0 border-t border-dashed border-ink pt-3.5 text-sm`}>
          <span data-testid="keyboard-name">{where}</span>{' '}
          <button type="button" className="-my-3 inline-block min-h-11 px-1 text-link underline hover:text-mark" onClick={() => setChoosing(true)}>
            Wrong map?
          </button>
        </p>
      )}
    </aside>
  );

  const mapAlt = steps?.length ? `Map: ${steps.map((s) => `${s.label} is ${s.hint.toLowerCase()}`).join('; ')}.` : 'Map of your keyboard.';

  // The frame, logo, heading and footer are plain HTML in index.html (and in the
  // prerendered pages), so crawlers and slow connections see them without this script.
  return (
    <>
    {layoutsIndex.status === 'error' && <LoadError what="the list of keyboards" onRetry={layoutsIndex.retry} />}
    {symbolsIndex.status === 'error' && <LoadError what="the list of symbols" onRetry={symbolsIndex.retry} />}

    {handheld && current && index && (
      <div className={`${INTER} flex flex-col gap-1.5 text-[13px]`}>
        <span>Map for the computer you're using:</span>
        <div className="flex gap-2">
          <select
            aria-label="Computer"
            className="min-w-0 flex-1 rounded-lg border-2 border-ink bg-transparent px-2.5 py-2 text-sm"
            value={current.os}
            onChange={(e) => {
              const os = e.target.value as OS;
              choose({ ...current, os, layoutId: sameOn(os, current.layoutId, index) });
            }}
          >
            {(['windows', 'macos', 'linux'] as const).map((o) => (
              <option key={o} value={o}>
                {COMPUTER[o]}
              </option>
            ))}
          </select>
          <LanguageSelect index={index} os={current.os} value={current.layoutId} onChange={(layoutId) => choose({ ...current, layoutId })} />
        </div>
      </div>
    )}

    {detecting ? (
      index ? (
        <Suspense fallback={<Status>Unrolling the map…</Status>}>
          <Onboarding
            index={index}
            languages={languages}
            recheck={recheck}
            onDone={(d, wantsList) => {
              setDetected(d);
              setNotice(null);
              setRecheck(false);
              setLearned(null);
              typed.current = [];
              if (wantsList) setChoosing(true);
            }}
          />
        </Suspense>
      ) : (
        layoutsIndex.status !== 'error' && <Status>Unrolling the map…</Status>
      )
    ) : (
      current &&
      index &&
      (choosing ? (
        <Suspense fallback={<Status>Unrolling the map…</Status>}>
          <Chooser
            index={index}
            value={current}
            keys={keys}
            onUse={(d) => {
              choose(d);
              setChoosing(false);
            }}
            onKeys={() => {
              setOnPage(false);
              setChoosing(false);
              setRecheck(true);
            }}
            onClose={() => setChoosing(false)}
          />
        </Suspense>
      ) : askEnter ? (
        <EnterQuestion onAnswer={(wideEnter) => setDetected({ ...current, wideEnter, ...(wideEnter ? {} : { shapeAssumed: false }) })} />
      ) : askShift ? (
        <ShiftQuestion onAnswer={(hasKey) => setDetected({ ...current, shape: hasKey ? 'iso' : 'ansi', shapeAssumed: false })} />
      ) : (
        <>
          <div className={`flex gap-8 ${side ? 'items-center' : 'flex-col'}`}>
          {legend}
          <div className={`${side ? 'min-w-0 flex-1' : 'w-full min-w-0'} ${phone ? 'flex flex-col gap-1' : ''}`}>
            <TreasureMap
              keys={keys}
              os={current.os}
              shape={current.shape}
              layout={layout.status === 'ready' ? layout.data : null}
              marks={marks}
              symbol={symbol?.c}
              pressed={pressed}
              small={tiny}
              chart
              label={mapAlt}
            />
            {/* Right under the map, so it reads as being about the map. */}
            {phone && (
              <button type="button" className={`${INTER} min-h-11 self-center px-3 text-sm text-link underline`} onClick={() => setChoosing(true)}>
                Wrong map?
              </button>
            )}
          </div>
        </div>
        {layout.status === 'ready' && <SymbolShelf layout={layout.data} symbols={symbolsIndex.data} current={symbol?.c} onPick={pickSymbol} />}
        </>
      ))
    )}
    </>
  );
}
