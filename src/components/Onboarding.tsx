// First visit: three quick questions, one at a time. Each one is a single tap or a
// single key press, and the answers are what the rest of the app relies on.
import { useEffect, useMemo, useRef, useState } from 'react';
import { prefilterByLayoutMap } from '../domain/calibration';
import { inferLayoutId, inferOs } from '../domain/inference';
import { narrow, nextKeyQuestion, pickLayout, startingCandidates, type KeyQuestion } from '../domain/onboarding';
import type { ProfileInput } from '../domain/profileStore';
import type { Landmarks, LayoutsIndex, OS, PhysicalShape } from '../domain/types';
import { loadLandmarks } from '../lib/data';
import { chromiumLayoutMap } from '../lib/layoutMap';
import { Button, OS_LABELS } from './ui';

interface Props {
  index: LayoutsIndex;
  languages: readonly string[];
  name?: string;
  /** `answered` is false when the person skipped, so later typing may still correct the guess. */
  onDone(input: ProfileInput, answered: boolean): void;
}

type Step = { kind: 'os' } | { kind: 'keys' } | { kind: 'shape'; layoutId: string };

const OS_HINT: Record<OS, string> = { macos: 'Mac, MacBook', windows: 'PC, Surface', linux: 'Ubuntu, Fedora, Arch and friends' };
const MODIFIER_CODES = /^(Shift|Control|Alt|Meta|OS|CapsLock|Fn)/;

export default function Onboarding({ index, languages, name = 'This computer', onDone }: Props) {
  const guessedOs = useMemo(() => inferOs(navigator.userAgent), []);
  const [os, setOs] = useState<OS>(guessedOs);
  const [step, setStep] = useState<Step>({ kind: 'os' });
  const [landmarks, setLandmarks] = useState<Landmarks | null>(null);
  const [failed, setFailed] = useState(false);
  const [candidates, setCandidates] = useState<string[]>([]);
  const [asked, setAsked] = useState<string[]>([]);
  const [typed, setTyped] = useState<string[]>([]);
  const [miss, setMiss] = useState<string | null>(null);
  const layoutMap = useRef<Map<string, string> | null>(null);

  // Fetch what the key question needs while the person reads the first one.
  useEffect(() => {
    let live = true;
    loadLandmarks()
      .then((lm) => live && setLandmarks(lm))
      .catch(() => live && setFailed(true));
    void chromiumLayoutMap().then((m) => {
      layoutMap.current = m;
    });
    return () => {
      live = false;
    };
  }, []);

  const guess = useMemo(() => inferLayoutId(os, languages, index), [os, languages, index]);
  const nameOf = (id: string) => index.find((l) => l.id === id)?.name ?? id;
  const shapeOf = (id: string): PhysicalShape => index.find((l) => l.id === id)?.defaultShape ?? 'ansi';

  const question: KeyQuestion | null = step.kind === 'keys' && landmarks ? nextKeyQuestion(candidates, landmarks, asked, guess) : null;

  const finishKeys = (left: readonly string[]) => {
    setStep({ kind: 'shape', layoutId: pickLayout(left, os, languages, guess) ?? guess });
  };

  const chooseOs = (picked: OS) => {
    setOs(picked);
    if (!landmarks) {
      // Without the key data we can still go on with the language guess.
      setStep({ kind: 'shape', layoutId: inferLayoutId(picked, languages, index) });
      return;
    }
    const pre = layoutMap.current ? prefilterByLayoutMap(layoutMap.current, landmarks, picked) : [];
    const start = startingCandidates(landmarks, picked, pre);
    const g = inferLayoutId(picked, languages, index);
    setCandidates(start);
    setAsked([]);
    setTyped([]);
    setMiss(null);
    if (nextKeyQuestion(start, landmarks, [], g)) setStep({ kind: 'keys' });
    else setStep({ kind: 'shape', layoutId: pickLayout(start, picked, languages, g) ?? g });
  };

  // Listen for the answer to the key question anywhere on the page.
  useEffect(() => {
    if (step.kind !== 'keys' || !landmarks || !question) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || MODIFIER_CODES.test(e.code)) return;
      // ' and / open quick find in Firefox; we want the key, not the side effect.
      e.preventDefault();
      if (e.getModifierState('AltGraph')) {
        setMiss('That was with AltGr held. Just the key on its own, please.');
        return;
      }
      if (!landmarks.codes.includes(e.code) || e.code === 'Space') {
        setMiss(`That was ${e.code}. Try ${question.where}.`);
        return;
      }
      const left = narrow(candidates, landmarks, { code: e.code, key: e.key, shiftKey: e.shiftKey });
      if (!left) {
        setMiss(`I don't know a layout that types "${e.key}" there. Try ${question.where} once more, or skip.`);
        return;
      }
      setMiss(null);
      const nowAsked = [...asked, e.code];
      setAsked(nowAsked);
      setTyped((t) => [...t, e.key === 'Dead' ? '´' : e.key]);
      setCandidates(left);
      if (!nextKeyQuestion(left, landmarks, nowAsked, guess)) finishKeys(left);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const done = (shape: PhysicalShape) => {
    if (step.kind !== 'shape') return;
    onDone({ name, os, osLayoutId: step.layoutId, keycapLayoutId: step.layoutId, physicalShape: shape, formFactor: 'tkl', modifierSwaps: {} }, true);
  };

  // ISO boards have a key nobody else has; pressing it answers the last question.
  useEffect(() => {
    if (step.kind !== 'shape') return;
    const onKey = (e: KeyboardEvent) => {
      // Macs report that key under a different code, so only trust it elsewhere.
      if (e.code === 'IntlBackslash' && os !== 'macos') done('iso');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const skipAll = () => {
    const pre = landmarks && layoutMap.current ? prefilterByLayoutMap(layoutMap.current, landmarks, guessedOs) : [];
    const id = pickLayout(pre, guessedOs, languages, inferLayoutId(guessedOs, languages, index)) ?? inferLayoutId(guessedOs, languages, index);
    onDone({ name, os: guessedOs, osLayoutId: id, keycapLayoutId: id, physicalShape: shapeOf(id), formFactor: 'tkl', modifierSwaps: {} }, false);
  };

  const n = step.kind === 'os' ? 1 : step.kind === 'keys' ? 2 : 3;

  return (
    <section aria-label="Quick setup" className="onboard rounded-3xl border border-line bg-card p-6 shadow-[0_30px_70px_-40px_rgb(0_0_0/0.45)] sm:p-10">
      <div className="mb-8 flex items-center justify-between gap-4">
        <ol className="flex items-center gap-2" aria-label={`Question ${n} of 3`}>
          {[1, 2, 3].map((i) => (
            <li key={i} className={`h-2 rounded-full transition-all ${i === n ? 'w-8 bg-accent' : i < n ? 'w-2 bg-ink' : 'w-2 bg-line'}`} />
          ))}
        </ol>
        <button type="button" onClick={skipAll} className="text-sm font-semibold text-ink-2 hover:text-ink">
          Skip and guess
        </button>
      </div>

      {step.kind === 'os' && (
        <div key="os" className="onboard-step space-y-6">
          <h2 className="text-3xl font-black tracking-tight sm:text-4xl">Which computer is this?</h2>
          <div role="group" aria-label="Operating system" className="grid gap-3 sm:grid-cols-3">
            {(['macos', 'windows', 'linux'] as const).map((o) => (
              <button
                key={o}
                type="button"
                onClick={() => chooseOs(o)}
                className={`onboard-choice ${o === guessedOs ? 'is-guess' : ''}`}
              >
                <span className="text-xl font-black">{OS_LABELS[o]}</span>
                <span className="text-sm text-ink-2">{o === guessedOs ? 'Looks like this one' : OS_HINT[o]}</span>
              </button>
            ))}
          </div>
          {failed && <p className="text-sm text-ink-2">The key check could not load, so I will guess the layout from your browser instead.</p>}
        </div>
      )}

      {step.kind === 'keys' && (
        <div key="keys" className="onboard-step space-y-6">
          {question ? (
            <>
              <h2 className="text-3xl font-black tracking-tight sm:text-4xl">
                {question.shift ? (
                  <>Hold Shift and press {question.code.replace('Digit', '')}</>
                ) : (
                  <>Press {question.where}</>
                )}
              </h2>
              <p className="text-ink-2">
                On the keyboard in front of you. Whatever it types tells me your layout.{asked.length > 0 ? ' Almost there.' : ''}
              </p>
              <div className="flex flex-wrap items-center gap-3" aria-live="polite">
                {typed.map((k, i) => (
                  <kbd key={i} className="cap cap-lg">
                    {k}
                  </kbd>
                ))}
                <kbd className="cap cap-lg cap-target" aria-hidden="true">
                  ?
                </kbd>
              </div>
              {miss && (
                <p role="alert" className="text-sm font-semibold text-accent">
                  {miss}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button variant="ghost" onClick={() => finishKeys(candidates)}>
                  I can't find it
                </Button>
                <Button variant="ghost" onClick={() => setStep({ kind: 'os' })}>
                  Back
                </Button>
              </div>
            </>
          ) : (
            <p className="text-ink-2">Loading…</p>
          )}
        </div>
      )}

      {step.kind === 'shape' && (
        <div key="shape" className="onboard-step space-y-6">
          <p className="text-sm font-semibold uppercase tracking-widest text-accent" data-testid="onboard-layout">
            {OS_LABELS[os]} · {nameOf(step.layoutId)}
          </p>
          <h2 className="text-3xl font-black tracking-tight sm:text-4xl">Is there a key between left Shift and Z?</h2>
          <ShapeHint />
          <div role="group" aria-label="Physical shape" className="grid gap-3 sm:grid-cols-3">
            <button type="button" className="onboard-choice" onClick={() => done('iso')}>
              <span className="text-xl font-black">Yes</span>
              <span className="text-sm text-ink-2">A short left Shift (ISO, common in Europe)</span>
            </button>
            <button type="button" className="onboard-choice" onClick={() => done('ansi')}>
              <span className="text-xl font-black">No</span>
              <span className="text-sm text-ink-2">A long left Shift (ANSI, common in the US)</span>
            </button>
            {(shapeOf(step.layoutId) === 'jis' || languages.some((l) => l.startsWith('ja'))) && (
              <button type="button" className="onboard-choice" onClick={() => done('jis')}>
                <span className="text-xl font-black">Japanese</span>
                <span className="text-sm text-ink-2">Has かな or 英数 keys (JIS)</span>
              </button>
            )}
          </div>
          <Button variant="ghost" onClick={() => setStep({ kind: 'os' })}>
            Start over
          </Button>
        </div>
      )}
    </section>
  );
}

/** Two little bottom-left corners side by side, so the question needs no jargon. */
function ShapeHint() {
  const key = (x: number, w: number, label: string, hot = false) => (
    <g key={`${x}${label}`} data-state={hot ? 'target' : undefined}>
      <rect x={x} y={0} width={w} height={34} rx={6} className="k-side" />
      <rect x={x + 4} y={3} width={w - 8} height={24} rx={4} className="k-top" />
      <text x={x + 9} y={19} className="k-ink" fontSize={11} fontWeight={700}>
        {label}
      </text>
    </g>
  );
  return (
    <div className="flex flex-wrap gap-6 text-xs text-ink-2" aria-hidden="true">
      <figure className="space-y-1">
        <svg viewBox="0 0 170 34" className="h-9 w-auto">
          {key(0, 54, 'Shift')}
          {key(58, 34, '?', true)}
          {key(96, 34, 'Z')}
          {key(134, 34, 'X')}
        </svg>
        <figcaption>Yes</figcaption>
      </figure>
      <figure className="space-y-1">
        <svg viewBox="0 0 170 34" className="h-9 w-auto">
          {key(0, 92, 'Shift')}
          {key(96, 34, 'Z')}
          {key(134, 34, 'X')}
        </svg>
        <figcaption>No</figcaption>
      </figure>
    </div>
  );
}
