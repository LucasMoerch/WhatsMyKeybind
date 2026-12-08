// First visit. Works out as much as the browser allows on its own, and only asks
// for key presses when that is not enough:
// - The OS comes from the user agent, which every desktop browser still reports.
// - Chromium's layout map gives the active layout's plain layer. Firefox and Safari
//   don't have it, and Brave hides it, so those get a few key questions instead.
// - ISO or ANSI can't be read at all; we assume what is usual for the layout and the
//   main page corrects it the moment someone presses the key only ISO boards have.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { prefilterByLayoutMap } from '../domain/calibration';
import { inferLayoutId, inferOs } from '../domain/inference';
import { narrow, progress, type KeyAnswer } from '../domain/onboarding';
import type { Landmarks, LayoutsIndex, OS } from '../domain/types';
import { loadLandmarks } from '../lib/data';
import { chromiumLayoutMap } from '../lib/layoutMap';
import type { Detected } from '../lib/remember';
import { mapKeys } from '../domain/steps';
import { TreasureMap } from './TreasureMap';

interface Props {
  index: LayoutsIndex;
  languages: readonly string[];
  /** Ignore the browser's layout map and check with key presses instead. */
  recheck?: boolean;
  /** wantsList: they skipped the questions to choose by hand. */
  onDone(d: Detected, wantsList?: boolean): void;
}

const MODIFIER_CODES = /^(Shift|Control|Alt|Meta|OS|CapsLock|Fn)/;
const NAVIGATION = /^(Tab|Escape|Arrow\w+|Home|End|PageUp|PageDown)$/;
// Named keys that still stand for a key press we can use or explain.
const TYPED = /^(Dead|Process|Unidentified)$/;

export default function Onboarding({ index, languages, recheck = false, onDone }: Props) {
  const [os] = useState<OS>(() => inferOs(navigator.userAgent));
  const [landmarks, setLandmarks] = useState<Landmarks | null>(null);
  const [failed, setFailed] = useState(false);
  // undefined while the browser is still answering, null when it has no map for us.
  const [map, setMap] = useState<Map<string, string> | null | undefined>(undefined);
  const [answers, setAnswers] = useState<KeyAnswer[]>([]);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [miss, setMiss] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    loadLandmarks(os)
      .then((lm) => live && setLandmarks(lm))
      .catch(() => live && setFailed(true));
    void chromiumLayoutMap().then((m) => live && setMap(recheck ? null : m));
    return () => {
      live = false;
    };
  }, [recheck, os]);

  const guess = useMemo(() => inferLayoutId(os, languages, index), [os, languages, index]);
  const mapped = useMemo(() => (landmarks && map ? prefilterByLayoutMap(map, landmarks, os) : []), [landmarks, map, os]);

  const ready = map !== undefined && (landmarks !== null || failed);
  const now = landmarks ? progress({ landmarks, os, languages, guess, mapped, answers, skipped, gaveUp: false }) : null;
  const question = ready ? (now?.question ?? null) : null;
  let result: { id: string; how: Detected['how'] } | null = null;
  if (ready && !question) result = now ? { id: now.pick, how: now.how } : { id: guess, how: 'language' };

  const finished = useRef(false);
  useEffect(() => {
    const r = result;
    if (!r || finished.current) return;
    finished.current = true;
    onDone({ os, layoutId: r.id, shape: index.find((l) => l.id === r.id)?.defaultShape ?? 'ansi', how: r.how, shapeAssumed: true });
  });

  // What the last key press did, so a press never goes by without an answer on screen.
  const [heard, setHeard] = useState<string | null>(null);
  const [focused, setFocused] = useState(() => document.hasFocus());
  useEffect(() => {
    const on = () => setFocused(true);
    const off = () => setFocused(false);
    window.addEventListener('focus', on);
    window.addEventListener('blur', off);
    return () => {
      window.removeEventListener('focus', on);
      window.removeEventListener('blur', off);
    };
  }, []);

  const take = (code: string, key: string, shiftKey: boolean) => {
    if (!question || !landmarks) return;
    setHeard(key.length === 1 ? key.toUpperCase() : key === 'Dead' ? 'an accent' : key);
    if (!landmarks.codes.includes(code) || code === 'Space') {
      setMiss(`That key is not the one marked on the map. Try ${question.where}.`);
      return;
    }
    const answer = { code, key, shiftKey };
    if (!now || !narrow(now.candidates, landmarks, answer)) {
      setMiss(`I don't know a keyboard that types "${key}" there. Try ${question.where} once more, or skip it.`);
      return;
    }
    setMiss(null);
    setAnswers((a) => [...a, answer]);
  };

  // Listen for the answer anywhere on the page. Capture phase, so nothing else on
  // the page gets to stop it first. The listener is added once and reads the latest
  // handler from a ref: re-adding it on every render loses real key presses, because
  // a state update from another listener re-renders between listeners of the same
  // event, and a listener removed mid-event is skipped.
  const onKeyRef = useRef<(e: KeyboardEvent) => void>(() => undefined);
  // A layout effect, so the handler for a new clue is in place before the clue is on
  // screen; a plain effect left a frame where a fast press hit the previous handler.
  useLayoutEffect(() => {
    onKeyRef.current = (e: KeyboardEvent) => {
      if (!question || !landmarks) return;
      if (e.repeat || MODIFIER_CODES.test(e.code)) return;
      // Keyboard users still need to move around and press the buttons below, so
      // Tab, Escape, the arrows and Enter or Space on a button are left alone.
      if (NAVIGATION.test(e.key)) return;
      if ((e.key === 'Enter' || e.key === ' ') && e.target instanceof Element && e.target.closest('button, a, input, select, textarea')) return;
      // Other named keys (F5, Backspace) are not the answer, but reloading or the
      // dev tools must keep working, so only say so and leave the browser alone.
      if (e.key.length > 1 && !TYPED.test(e.key)) {
        take(e.code, e.key, e.shiftKey);
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) {
        setMiss('That was with another key held. Just the key on its own, please.');
        return;
      }
      // ' and / open quick find in Firefox; we want the key, not the side effect.
      e.preventDefault();
      // Linux and macOS report AltGr with altKey false, so check it on its own.
      if (e.getModifierState('AltGraph')) {
        setMiss('That was with AltGr held. Just the key on its own, please.');
        return;
      }
      // An input method (fcitx, IBus) can take the key and hide what it typed.
      if (e.key === 'Process' || e.key === 'Unidentified' || e.isComposing) {
        setMiss('Your input method kept that key to itself. Switch it off for a moment, or skip and pick from a list.');
        return;
      }
      take(e.code, e.key, e.shiftKey);
    };
  });
  // Same reason as above: in place before the first clue shows, not a frame later.
  useLayoutEffect(() => {
    const onKey = (e: KeyboardEvent) => onKeyRef.current(e);
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  // Each clue replaces the last one. When that took the focus with it, put it on the
  // new clue so a screen reader reads it; a button someone tabbed to keeps it.
  const clue = question?.code;
  useEffect(() => {
    if (!clue) return;
    const active = document.activeElement;
    if (!active || active === document.body) document.getElementById('clue-heading')?.focus({ preventScroll: true });
  }, [clue]);

  const skipToList = () => {
    finished.current = true;
    onDone({ os, layoutId: guess, shape: index.find((l) => l.id === guess)?.defaultShape ?? 'ansi', how: 'language', shapeAssumed: true }, true);
  };

  const shape = index.find((l) => l.id === guess)?.defaultShape ?? 'ansi';
  const keys = useMemo(() => mapKeys({ os, shape }), [os, shape]);

  // Usually over in a blink, so nothing more than a line: a card would only flash.
  if (!question)
    return (
      <p role="status" className="font-ui text-sm">
        Checking your keyboard…
      </p>
    );

  const heading = question.shift ? `Hold Shift and press ${question.code.replace('Digit', '')}` : `Press ${question.where}`;
  const named = [...heading.matchAll(/\b([A-Z0-9])\b/g)].map(([, c = '']) => (/\d/.test(c) ? `Digit${c}` : `Key${c}`));
  const landmarksShown = question.shift ? [...named, 'ShiftLeft', 'ShiftRight'] : named;

  return (
    <section aria-labelledby="clue-heading" className="flex flex-1 flex-col gap-6">
      <div className="flex items-center gap-4">
        <span className="text-[15px] tracking-[0.18em] uppercase">Let's draw your map</span>
        <span className="flex items-center gap-2 font-hand text-2xl font-bold text-mark">
          Clue {answers.length + skipped.length + 1}
          <span aria-hidden="true" className="flex gap-1">
            {[...answers, ...skipped].map((_, i) => (
              <span key={i} className="h-2.5 w-2.5 rounded-full bg-mark" />
            ))}
            <span className="h-2.5 w-2.5 rounded-full border-2 border-mark" />
          </span>
        </span>
      </div>
      <div key={question.code} className="flex flex-col gap-2">
        <h2 id="clue-heading" tabIndex={-1} className="m-0 text-4xl outline-none leading-snug font-normal sm:text-5xl">
          {heading.split(/\b([A-Z0-9])\b/).map((part, i) =>
            i % 2 ? (
              <span key={i} className="keytoken">
                {part}
              </span>
            ) : (
              part
            ),
          )}
        </h2>
        <p className="m-0 font-ui text-base" data-testid="onboard-why">
          Whatever it types tells us which keyboard you have. Nothing is saved.
        </p>
      </div>
      {!focused && (
        <p role="alert" className="m-0 font-ui text-base font-semibold text-mark">
          Click anywhere on this page first, then press the key.
        </p>
      )}
      {miss && (
        <p role="alert" className="m-0 font-ui text-sm font-semibold text-mark">
          {miss}
        </p>
      )}
      <TreasureMap keys={keys} os={os} shape={shape} layout={null} fog={{ ask: question.code, landmarks: landmarksShown }} label="Map: the key to press is marked with a question mark." />
      <div className="mt-auto flex flex-wrap items-center justify-between gap-4 border-t border-dashed border-ink pt-4 font-ui text-sm">
        <span className="flex items-center gap-2" aria-live="polite" data-testid="heard">
          <span aria-hidden="true" className="listening h-3 w-3 rounded-full bg-mark" />
          {heard ? `Heard ${heard}. Listening for your key press` : 'Listening for your key press'}
        </span>
        <span className="flex flex-wrap gap-5">
          <button type="button" className="text-link underline hover:text-mark" onClick={() => setSkipped((s) => [...s, question.code])}>
            I can't find that key
          </button>
          <button type="button" className="text-link underline hover:text-mark" onClick={skipToList}>
            Skip, I'll pick from a list
          </button>
        </span>
      </div>
    </section>
  );
}
