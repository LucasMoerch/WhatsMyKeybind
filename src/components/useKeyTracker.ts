import { useLayoutEffect, useRef, useState } from 'react';
import type { TypedKey } from '../domain/inference';

export interface KeySnapshot extends TypedKey {
  location: number;
  modifiers: string[];
}

function snapshot(e: KeyboardEvent): KeySnapshot {
  const modifiers: string[] = [];
  if (e.shiftKey) modifiers.push('Shift');
  if (e.ctrlKey) modifiers.push('Ctrl');
  if (e.altKey) modifiers.push('Alt');
  if (e.metaKey) modifiers.push('Meta');
  const altGraph = e.getModifierState?.('AltGraph') ?? false;
  if (altGraph) modifiers.push('AltGraph');
  if (e.getModifierState?.('CapsLock')) modifiers.push('CapsLock');
  return { code: e.code, key: e.key, location: e.location, shiftKey: e.shiftKey, altKey: e.altKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey, altGraph, modifiers };
}

/**
 * Listens to every key on the page, including typing in the search box, so the
 * diagram can light up whatever the user presses without a dedicated test field.
 */
export function useKeyTracker(onKey?: (k: KeySnapshot) => void) {
  const [pressed, setPressed] = useState<string[]>([]);
  const [last, setLast] = useState<KeySnapshot | null>(null);
  const cb = useRef(onKey);
  // Layout effects, not plain ones. A plain effect runs a moment after the page is
  // drawn, so a key pressed right after the keyboard was detected still reached the
  // old callback, which hadn't seen the detection yet and threw the press away.
  useLayoutEffect(() => {
    cb.current = onKey;
  });

  useLayoutEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (!e.code) return;
      const snap = snapshot(e);
      setLast(snap);
      setPressed((cur) => (cur.includes(e.code) ? cur : [...cur, e.code]));
      if (!e.repeat) cb.current?.(snap);
    };
    const up = (e: KeyboardEvent) => {
      // macOS never sends keyup for keys released while Command is held.
      if (e.code === 'MetaLeft' || e.code === 'MetaRight') setPressed([]);
      else setPressed((cur) => cur.filter((c) => c !== e.code));
    };
    const reset = () => setPressed([]);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', reset);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', reset);
    };
  }, []);

  return { pressed, last };
}
