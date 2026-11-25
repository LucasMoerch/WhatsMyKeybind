import { Fragment } from 'react';
import type { KeyStroke, OS, Resolution, ResolveResult, SymbolEntry } from '../domain/types';
import { Kbd } from './ui';

function Chord({ stroke, size = 'lg' }: { stroke: KeyStroke; size?: 'md' | 'lg' }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      {stroke.modifiers.map((m, i) => (
        <Fragment key={`${m.code}-${i}`}>
          <Kbd tone="mod" size={size}>
            {m.label}
          </Kbd>
          <span aria-hidden="true" className="text-2xl font-light text-ink-2">
            +
          </span>
        </Fragment>
      ))}
      <Kbd tone="target" size={size}>
        {stroke.keyLabel || stroke.code}
      </Kbd>
    </span>
  );
}

function say(stroke: KeyStroke): string {
  const key = stroke.keyLabel === ' ' ? 'Space' : stroke.keyLabel;
  if (!stroke.modifiers.length) return `Press ${key}.`;
  return `Hold ${stroke.modifiers.map((m) => m.label).join(' and ')}, then press ${key}.`;
}

function Notes({ stroke }: { stroke: KeyStroke }) {
  const remapped = stroke.modifiers.filter((m) => m.role !== 'capsLock' && !m.label.toLowerCase().includes(m.role.toLowerCase()));
  return (
    <>
      {remapped.map((m) => (
        <p key={m.code} className="text-sm text-ink-2">
          Your {m.label} key acts as {m.role} on this computer.
        </p>
      ))}
      {stroke.fnHint && <p className="text-sm font-semibold text-accent">Not on a 60% board: {stroke.fnHint}.</p>}
    </>
  );
}

function OptionBody({ option, big }: { option: Resolution; big: boolean }) {
  const size = big ? 'lg' : 'md';
  if (option.kind === 'direct') {
    return (
      <div className="space-y-2">
        <Chord stroke={option.stroke} size={size} />
        <p className="text-sm text-ink-2">
          {say(option.stroke)} <span className="font-mono text-xs">({option.stroke.code})</span>
        </p>
        <Notes stroke={option.stroke} />
      </div>
    );
  }
  if (option.kind === 'deadKey') {
    return (
      <ol className="space-y-3">
        {option.steps.map((s, i) => (
          <li key={i} className="flex flex-wrap items-center gap-3">
            <span className="grid size-7 place-items-center rounded-full bg-step text-sm font-bold text-white">{i + 1}</span>
            <Chord stroke={s} size={size} />
            {i === 0 && <span className="text-sm text-ink-2">dead key {option.dead}, nothing shows yet</span>}
            <Notes stroke={s} />
          </li>
        ))}
      </ol>
    );
  }
  return <Fallback option={option} />;
}

function Fallback({ option }: { option: Extract<Resolution, { kind: 'unicode' }> }) {
  const os: Record<OS, string> = { macos: 'macOS', windows: 'Windows', linux: 'Linux' };
  return (
    <div className="space-y-2 text-sm">
      <p className="text-base">No key on this layout types it. {os[option.os]} can still enter it by code:</p>
      <ol className="list-decimal space-y-1 pl-5">
        {option.steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      {option.notes.map((n) => (
        <p key={n} className="text-ink-2">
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
    <section aria-labelledby={headingId} className="space-y-4">
      <h2 id={headingId} className="flex items-center gap-4">
        <span className="grid size-20 shrink-0 place-items-center rounded-2xl border border-line bg-paper-2 text-5xl">{symbol.c}</span>
        <span>
          <span className="block text-xs font-semibold tracking-widest text-ink-2 uppercase">How to type</span>
          <span className="block text-lg font-bold capitalize">{symbol.n.toLowerCase()}</span>
          <span className="font-mono text-xs text-ink-2">U+{symbol.cp}</span>
        </span>
      </h2>
      <ul className="space-y-3">
        {shown.map((o, i) => (
          <li key={i}>
            <div className={`rounded-2xl border p-4 transition-colors ${i === selected ? 'border-ink bg-paper-2/60' : 'border-line'}`}>
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="text-xs font-bold tracking-widest text-ink-2 uppercase">
                  {i === 0 ? 'Best: ' : ''}
                  {KIND_LABEL[o.kind]}
                </span>
                {o.kind !== 'unicode' && (
                  <button type="button" onClick={() => onSelect(i)} aria-pressed={i === selected} className="chip text-xs">
                    {i === selected ? 'Shown on diagram' : 'Show on diagram'}
                  </button>
                )}
              </div>
              <OptionBody option={o} big={i === 0} />
            </div>
          </li>
        ))}
      </ul>
      {result.unreachable.length > 0 && (
        <p className="rounded-xl bg-accent-soft p-3 text-sm">
          Your OS layout also puts {symbol.c} on{' '}
          {result.unreachable.map((u) => (
            <code key={`${u.code}-${u.layer}`} className="mr-1 font-mono">
              {u.code}
            </code>
          ))}
          , a key your board does not have.
        </p>
      )}
    </section>
  );
}
