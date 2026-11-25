// Loaded lazily: it pulls in landmarks.json, which nobody needs until they calibrate.
import { useMemo, useState, type KeyboardEvent } from 'react';
import { CALIBRATION_STEPS, evaluateCalibration, nextStep, prefilterByLayoutMap } from '../domain/calibration';
import type { CalibrationObservation, LayoutsIndex, Mismatch, OS, PhysicalShape } from '../domain/types';
import { loadLandmarks } from '../lib/data';
import { KeyboardDiagram } from './KeyboardDiagram';
import { Button, fieldClass, OS_LABELS } from './ui';
import { useAsync } from './useAsync';

interface Props {
  os: OS;
  expectedShape: PhysicalShape;
  layouts: LayoutsIndex;
  onApply(result: { osLayoutId: string; physicalShape: PhysicalShape }): void;
  onClose(): void;
}

interface LayoutMapLike {
  get(code: string): string | undefined;
  forEach(cb: (value: string, key: string) => void): void;
}
interface NavigatorWithKeyboard {
  keyboard?: { getLayoutMap?: () => Promise<LayoutMapLike> };
}

const MODIFIER_CODE = /^(Shift|Control|Alt|Meta|CapsLock|Fn)/;

export default function CalibrationWizard({ os: initialOs, expectedShape, layouts, onApply, onClose }: Props) {
  const landmarks = useAsync('landmarks', loadLandmarks);
  const [os, setOs] = useState<OS>(initialOs);
  const [observations, setObservations] = useState<CalibrationObservation[]>([]);
  const [hint, setHint] = useState<string[] | null>(null);
  const [hintMessage, setHintMessage] = useState<string | null>(null);
  const layoutMapApi = (navigator as Navigator & NavigatorWithKeyboard).keyboard?.getLayoutMap;

  const result = useMemo(() => {
    if (landmarks.status !== 'ready') return null;
    const r = evaluateCalibration({ os, landmarks: landmarks.data, observations, expectedShape });
    if (hint) r.candidates = r.candidates.filter((c) => hint.includes(c.id));
    return r;
  }, [landmarks, os, observations, expectedShape, hint]);

  const step = result ? nextStep(observations, result.candidates.length) : null;
  const done = result !== null && (step === null || result.candidates.length === 0);
  const name = (id: string) => {
    const l = layouts.find((x) => x.id === id);
    return l ? `${l.name}${l.region ? ` (${l.region})` : ''}` : id;
  };

  const record = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!step || e.key === 'Tab') return;
    e.preventDefault();
    // Holding Shift is fine; we wait for the actual key.
    if (MODIFIER_CODE.test(e.code)) return;
    setObservations((cur) => [...cur, { stepId: step.id, code: e.code, key: e.key, shiftKey: e.shiftKey, skipped: false }]);
  };

  const applyLayoutMapHint = async () => {
    try {
      const map = await layoutMapApi?.call((navigator as Navigator & NavigatorWithKeyboard).keyboard);
      if (!map || landmarks.status !== 'ready') return;
      const entries = new Map<string, string>();
      map.forEach((v, k) => entries.set(k, v));
      const ids = prefilterByLayoutMap(entries, landmarks.data, os);
      setHint(ids);
      setHintMessage(`Chromium hint kept ${ids.length} layout(s).`);
    } catch {
      setHintMessage('The browser refused to share its layout map.');
    }
  };

  const describe = (m: Mismatch): string => {
    switch (m.kind) {
      case 'macIsoSwap':
        return 'macOS reports your top-left key as IntlBackslash and the key left of Z as Backquote. That is normal for ISO keyboards on a Mac, and the diagram accounts for it.';
      case 'shapeConflict':
        return `ANSI/ISO mismatch: your profile says ${m.expected.toUpperCase()}, but this keyboard behaves like ${m.observed.toUpperCase()}.`;
      case 'unreachableKeys':
        return `ANSI/ISO mismatch: your board has no key left of Z, which types ${m.chars.join(' and ')} on ${name(m.layoutId)}. Search for those symbols to find another way to type them.`;
    }
  };

  return (
    <div role="dialog" aria-label="Calibration" className="space-y-3 rounded-lg border border-sky-300 p-3 dark:border-sky-800">
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-sm">
          OS on this computer
          <select aria-label="OS on this computer"
            className={fieldClass}
            value={os}
            onChange={(e) => {
              setOs(e.target.value as OS);
              setObservations([]);
              setHint(null);
            }}
          >
            {(['macos', 'windows', 'linux'] as const).map((o) => (
              <option key={o} value={o}>
                {OS_LABELS[o]}
              </option>
            ))}
          </select>
        </label>
        {layoutMapApi && (
          <Button onClick={() => void applyLayoutMapHint()} disabled={landmarks.status !== 'ready'}>
            Pre-filter with layout map (Chromium only)
          </Button>
        )}
        <Button
          onClick={() => {
            setObservations([]);
            setHint(null);
            setHintMessage(null);
          }}
        >
          Start over
        </Button>
        <Button onClick={onClose}>Close</Button>
      </div>
      {hintMessage && <p className="text-sm">{hintMessage}</p>}
      {landmarks.status === 'loading' && <p role="status">Loading layout data…</p>}
      {landmarks.status === 'error' && (
        <div role="alert" className="text-sm text-rose-700">
          Could not load calibration data. <Button onClick={landmarks.retry}>Retry</Button>
        </div>
      )}
      {result && step && !done && (
        <div className="space-y-2">
          <p className="text-sm font-medium" data-testid="calibration-prompt">
            Step {observations.length + 1}: {step.prompt}
          </p>
          <KeyboardDiagram
            compact
            board={{ os, shape: expectedShape === 'ansi' && step.id === 'leftOfZ' ? 'iso' : expectedShape, formFactor: '60' }}
            keycapLayout={null}
            osLayout={null}
            layer="normal"
            highlight={{ positions: [step.position] }}
          />
          <div
            role="textbox"
            aria-label="Calibration key capture"
            aria-readonly="true"
            tabIndex={0}
            autoFocus
            onKeyDown={record}
            className="rounded-lg border-2 border-dashed border-sky-400 p-3 text-sm focus:border-sky-600 focus:outline-none"
          >
            Focus here and press the highlighted key.
          </div>
          {step.optional && (
            <Button onClick={() => setObservations((cur) => [...cur, { stepId: step.id, code: '', key: '', shiftKey: false, skipped: true }])}>
              Skip, my board has no such key
            </Button>
          )}
          <p className="text-xs text-slate-500">{result.candidates.length} matching layout(s) so far.</p>
        </div>
      )}
      {result && (done || observations.length > 0) && (
        <div className="space-y-2" data-testid="calibration-result">
          <p className="text-sm">
            Detected shape: <strong data-testid="calibration-shape">{result.shape.toUpperCase()}</strong>
          </p>
          {result.mismatches.map((m) => (
            <p key={m.kind} role="note" className="rounded bg-amber-50 p-2 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
              {describe(m)}
            </p>
          ))}
          {done && result.candidates.length === 0 && <p className="text-sm">No layout matched. Check the OS above and start over.</p>}
          {done && (
            <ul className="space-y-1" aria-label="Matching layouts">
              {result.candidates.slice(0, 8).map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-2 text-sm">
                  <span>{name(c.id)}</span>
                  <Button onClick={() => onApply({ osLayoutId: c.id, physicalShape: result.shape })}>Use {name(c.id)}</Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <p className="sr-only">Calibration has {CALIBRATION_STEPS.length} steps at most.</p>
    </div>
  );
}
