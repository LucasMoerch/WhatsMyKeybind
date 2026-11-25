import { useRef, useState, type KeyboardEvent } from 'react';

interface Props {
  onPressedChange(codes: string[]): void;
}

interface Snapshot {
  code: string;
  key: string;
  location: number;
  modifiers: string[];
}

const LOCATIONS = ['standard', 'left', 'right', 'numpad'];

function activeModifiers(e: KeyboardEvent): string[] {
  const mods: string[] = [];
  if (e.shiftKey) mods.push('Shift');
  if (e.ctrlKey) mods.push('Ctrl');
  if (e.altKey) mods.push('Alt');
  if (e.metaKey) mods.push('Meta');
  if (e.getModifierState?.('AltGraph')) mods.push('AltGraph');
  if (e.getModifierState?.('CapsLock')) mods.push('CapsLock');
  return mods;
}

export function KeystrokeTester({ onPressedChange }: Props) {
  const pressed = useRef<string[]>([]);
  const [last, setLast] = useState<Snapshot | null>(null);

  const publish = (next: string[]) => {
    pressed.current = next;
    onPressedChange(next);
  };

  const down = (e: KeyboardEvent<HTMLDivElement>) => {
    // Let Tab through so keyboard users can leave the tester.
    if (e.key !== 'Tab') e.preventDefault();
    setLast({ code: e.code, key: e.key, location: e.location, modifiers: activeModifiers(e) });
    if (!pressed.current.includes(e.code)) publish([...pressed.current, e.code]);
  };

  const up = (e: KeyboardEvent<HTMLDivElement>) => {
    // macOS never sends keyup for keys released while Command is held, so clear everything with Command.
    if (e.code === 'MetaLeft' || e.code === 'MetaRight') publish([]);
    else publish(pressed.current.filter((c) => c !== e.code));
  };

  const cell = 'rounded bg-slate-100 px-2 py-1 font-mono dark:bg-slate-800';
  return (
    <div className="space-y-2">
      <div
        role="textbox"
        aria-label="Keystroke tester"
        aria-readonly="true"
        tabIndex={0}
        onKeyDown={down}
        onKeyUp={up}
        onBlur={() => publish([])}
        className="rounded-lg border-2 border-dashed border-slate-300 p-3 text-sm text-slate-600 focus:border-emerald-500 focus:outline-none dark:border-slate-600 dark:text-slate-300"
      >
        Click here, then press keys on the keyboard you are holding. The key lights up on the diagram.
      </div>
      <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-xs text-slate-500">event.code</dt>
          <dd data-testid="tester-code" className={cell}>
            {last?.code ?? '–'}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">event.key</dt>
          <dd data-testid="tester-key" className={cell}>
            {last ? (last.key === ' ' ? '(space)' : last.key) : '–'}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">event.location</dt>
          <dd data-testid="tester-location" className={cell}>
            {last ? `${last.location} (${LOCATIONS[last.location] ?? '?'})` : '–'}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Modifiers</dt>
          <dd data-testid="tester-modifiers" className={cell}>
            {last ? last.modifiers.join(' + ') || 'none' : '–'}
          </dd>
        </div>
      </dl>
    </div>
  );
}
