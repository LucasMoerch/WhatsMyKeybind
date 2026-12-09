// "Wrong map?": pick the computer and the language printed on the keys by hand.
// Two plain questions with big buttons, because the people who end up here are the
// ones the detection failed, and a long dropdown of layout names lost them before.
import { useState } from 'react';
import type { DiagramKey } from '../domain/geometry';
import { COMPUTER, PLAIN, sameOn, shapeOf } from '../domain/plain';
import type { LayoutsIndex, OS } from '../domain/types';
import type { Detected } from '../lib/remember';
import { LanguageSelect } from './LanguageSelect';
import { EnterPicture, ShiftPicture, useFocusOnMount, useOneOrTwo } from './EnterPicture';
import { TreasureMap } from './TreasureMap';

interface Props {
  index: LayoutsIndex;
  value: Detected;
  keys: readonly DiagramKey[];
  onUse(d: Detected): void;
  /** Find it with key presses instead. */
  onKeys(): void;
  onClose(): void;
}

function Choice({ on, onClick, children, big }: { on: boolean; onClick(): void; children: React.ReactNode; big?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`relative rounded-lg border-ink bg-transparent ${big ? 'min-w-[120px] px-6 py-4 text-2xl' : 'px-4 py-2 text-lg'} ${
        on ? 'border-[3px] !border-mark bg-hi' : 'border-2'
      }`}
    >
      {children}
      {on && (
        <span aria-hidden="true" className="absolute -top-4 -right-2 font-hand text-3xl font-bold text-mark">
          X
        </span>
      )}
    </button>
  );
}

export default function Chooser({ index, value, keys, onUse, onKeys, onClose }: Props) {
  const [os, setOs] = useState<OS>(value.os);
  const [layoutId, setLayoutId] = useState(value.layoutId);
  const plain = PLAIN.find((p) => p.ids[os] === layoutId);
  const [more, setMore] = useState(!plain);
  const [wideEnter, setWideEnter] = useState(!!value.wideEnter);

  const pickOs = (o: OS) => {
    setOs(o);
    setLayoutId(sameOn(o, layoutId, index));
  };

  // A shape seen from a key press belongs to the keyboard, not the language, so it
  // stays when another language is picked. Only an assumed one follows the layout.
  const keep = (os === value.os && layoutId === value.layoutId) || value.shapeAssumed === false;
  const usual = shapeOf(index, layoutId);
  // Only layouts that put symbols on the key left of Z ask about it. Picked here, the
  // answer is the person's own, so it wins over what the layout usually has.
  const asksShift = usual === 'iso';
  const [isoKey, setIsoKey] = useState<boolean | undefined>();
  const guess = keep ? value.shape : usual;
  const shape = asksShift && isoKey !== undefined ? (isoKey ? 'iso' : 'ansi') : guess;
  // Only when the question is on screen; otherwise the digits mean nothing here.
  useOneOrTwo((wide) => shape === 'iso' && setWideEnter(wide));
  const use = () => {
    // Only a tap on the Shift pictures counts as being told. Left alone, the shape stays
    // a guess that can follow the next language picked.
    const assumed = isoKey !== undefined ? false : keep ? value.shapeAssumed : true;
    onUse({ os, layoutId, shape, how: 'you', shapeAssumed: assumed, ...(shape === 'iso' ? { wideEnter } : {}) });
  };

  const heading = useFocusOnMount<HTMLHeadingElement>();
  return (
    <div className="relative flex flex-1 items-center justify-center py-6">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center opacity-60">
        <div className="w-full">
          <TreasureMap keys={keys} os={os} shape={value.shape} layout={null} fog={{ ask: '', landmarks: [] }} label="" />
        </div>
      </div>
      <section aria-labelledby="choose-heading" className="relative flex w-full max-w-[620px] flex-col gap-6 border-2 border-ink bg-legend p-7 shadow-[6px_8px_0_var(--shadow)]">
        <div className="flex items-start justify-between gap-4">
          <h2 id="choose-heading" ref={heading} tabIndex={-1} className="m-0 text-4xl font-normal outline-none">
            Which map is yours?
          </h2>
          <button type="button" onClick={onClose} className="-my-2 min-h-11 px-1 font-ui text-sm text-link underline hover:text-mark">
            Back
          </button>
        </div>

        <div role="group" aria-labelledby="choose-computer" className="flex flex-col gap-3">
          <span id="choose-computer" className="text-[15px] tracking-[0.18em] uppercase">
            Your computer
          </span>
          <div className="flex flex-wrap gap-3">
            {(['windows', 'macos', 'linux'] as const).map((o) => (
              <Choice key={o} big on={o === os} onClick={() => pickOs(o)}>
                {COMPUTER[o]}
              </Choice>
            ))}
          </div>
        </div>

        <div role="group" aria-labelledby="choose-language" className="flex flex-col gap-3">
          <span id="choose-language" className="text-[15px] tracking-[0.18em] uppercase">
            Language printed on your keys
          </span>
          <div className="flex flex-wrap gap-2">
            {PLAIN.map((p) => (
              <Choice key={p.name} on={p.ids[os] === layoutId} onClick={() => setLayoutId(p.ids[os])}>
                {p.name}
              </Choice>
            ))}
            {!more && (
              <button type="button" onClick={() => setMore(true)} className="px-3 py-2 text-lg text-link underline hover:text-mark">
                More…
              </button>
            )}
          </div>
          {more && <LanguageSelect index={index} os={os} value={layoutId} onChange={setLayoutId} className="max-w-sm flex-none py-2.5 text-base" />}
        </div>

        {asksShift && (
          <div role="group" aria-labelledby="choose-shift" className="flex flex-col gap-3">
            <span id="choose-shift" className="text-[15px] tracking-[0.18em] uppercase">
              Left of Z
            </span>
            <div className="flex flex-wrap gap-3">
              <Choice on={shape === 'iso'} onClick={() => setIsoKey(true)}>
                <ShiftPicture iso />
                <span className="block font-ui text-sm">A key before Z</span>
              </Choice>
              <Choice on={shape === 'ansi'} onClick={() => setIsoKey(false)}>
                <ShiftPicture iso={false} />
                <span className="block font-ui text-sm">Long Shift, then Z</span>
              </Choice>
            </div>
          </div>
        )}

        {shape === 'iso' && (
          <div role="group" aria-labelledby="choose-enter" className="flex flex-col gap-3">
            <span id="choose-enter" className="text-[15px] tracking-[0.18em] uppercase">
              Your Enter key
            </span>
            <div className="flex flex-wrap gap-3">
              <Choice on={!wideEnter} onClick={() => setWideEnter(false)}>
                <EnterPicture wide={false} />
                <span className="block font-ui text-sm">1 Tall, two rows</span>
              </Choice>
              <Choice on={wideEnter} onClick={() => setWideEnter(true)}>
                <EnterPicture wide />
                <span className="block font-ui text-sm">2 Wide, one row</span>
              </Choice>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-dashed border-ink pt-5">
          <button type="button" onClick={onKeys} className="min-h-11 text-left font-ui text-sm text-link underline hover:text-mark">
            Not sure? Find it with a few key presses
          </button>
          <button type="button" onClick={use} className="rounded-lg bg-ink px-6 py-3 text-xl text-legend hover:bg-mark">
            Use this map
          </button>
        </div>
      </section>
    </div>
  );
}
