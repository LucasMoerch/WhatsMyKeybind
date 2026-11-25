import { Fragment } from 'react';
import type { KeyStroke, Resolution, ResolveResult, SymbolEntry } from '../domain/types';
import { Kbd } from './ui';

function Chord({ stroke }: { stroke: KeyStroke }) {
  const parts = [...stroke.modifiers.map((m) => m.label), stroke.keyLabel || stroke.code];
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {parts.map((p, i) => (
        <Fragment key={i}>
          {i > 0 && <span aria-hidden="true">+</span>}
          <Kbd>{p}</Kbd>
        </Fragment>
      ))}
    </span>
  );
}

function StrokeDetail({ stroke }: { stroke: KeyStroke }) {
  const swapped = stroke.modifiers.filter((m) => m.role !== 'capsLock' && !m.label.toLowerCase().includes(m.role.toLowerCase()));
  return (
    <span className="block text-xs text-slate-500">
      physical key <code>{stroke.code}</code>
      {swapped.map((m) => (
        <span key={m.code}>
          , {m.label} acts as {m.role}
        </span>
      ))}
      {stroke.fnHint && <span className="text-rose-600 dark:text-rose-400">. Not on a 60% board: {stroke.fnHint}</span>}
    </span>
  );
}

function OptionBody({ option }: { option: Resolution }) {
  if (option.kind === 'direct') {
    return (
      <>
        <Chord stroke={option.stroke} />
        <StrokeDetail stroke={option.stroke} />
      </>
    );
  }
  if (option.kind === 'deadKey') {
    return (
      <ol className="space-y-1">
        <li>
          <span className="mr-1 font-semibold">1.</span>
          <Chord stroke={option.steps[0]} /> <span className="text-sm">(dead key {option.dead}, nothing appears yet)</span>
          <StrokeDetail stroke={option.steps[0]} />
        </li>
        <li>
          <span className="mr-1 font-semibold">2.</span>
          <Chord stroke={option.steps[1]} />
          <StrokeDetail stroke={option.steps[1]} />
        </li>
      </ol>
    );
  }
  return (
    <div className="space-y-1 text-sm">
      <p>Not on this layout. Use the OS Unicode input instead:</p>
      <ol className="list-decimal space-y-1 pl-5">
        {option.steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      {option.notes.map((n) => (
        <p key={n} className="text-xs text-amber-700 dark:text-amber-400">
          {n}
        </p>
      ))}
    </div>
  );
}

const KIND_LABEL = { direct: 'Key combination', deadKey: 'Dead key sequence', unicode: 'Unicode input' } as const;

interface Props {
  symbol: SymbolEntry;
  result: ResolveResult;
  selected: number;
  onSelect(i: number): void;
}

export function KeybindPanel({ symbol, result, selected, onSelect }: Props) {
  const headingId = `howto-${symbol.cp}`;
  const shown = result.options.slice(0, 6);
  return (
    <section aria-labelledby={headingId} className="space-y-3">
      <h3 id={headingId} className="flex items-baseline gap-3">
        <span className="text-4xl">{symbol.c}</span>
        <span className="text-sm text-slate-600 dark:text-slate-400">
          How to type {symbol.n.toLowerCase()} <span className="font-mono">U+{symbol.cp}</span>
        </span>
      </h3>
      <ul className="space-y-2">
        {shown.map((o, i) => (
          <li key={i}>
            <div
              className={`rounded-lg border p-3 ${i === selected ? 'border-sky-500 bg-sky-50 dark:bg-sky-950' : 'border-slate-200 dark:border-slate-700'}`}
            >
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  {i === 0 ? 'Best: ' : ''}
                  {KIND_LABEL[o.kind]}
                </span>
                {o.kind !== 'unicode' && (
                  <button
                    type="button"
                    onClick={() => onSelect(i)}
                    aria-pressed={i === selected}
                    className="text-xs text-sky-700 underline focus-visible:outline-2 focus-visible:outline-sky-500 dark:text-sky-400"
                  >
                    {i === selected ? 'Shown on diagram' : 'Show on diagram'}
                  </button>
                )}
              </div>
              <OptionBody option={o} />
            </div>
          </li>
        ))}
      </ul>
      {result.unreachable.length > 0 && (
        <p className="text-sm text-amber-800 dark:text-amber-300">
          Your OS layout also puts {symbol.c} on{' '}
          {result.unreachable.map((u) => (
            <code key={`${u.code}-${u.layer}`} className="mr-1">
              {u.code}
            </code>
          ))}
          , a key your physical board does not have.
        </p>
      )}
    </section>
  );
}
