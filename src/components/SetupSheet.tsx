// Loaded lazily: only people who want to adjust or add a keyboard need it.
import { useState } from 'react';
import type { ProfileInput } from '../domain/profileStore';
import type { LayoutsIndex, ModifierSwaps, OS } from '../domain/types';
import { Button, fieldClass, OS_LABELS, Segmented } from './ui';

const swappedSwaps = (os: OS): ModifierSwaps =>
  os === 'macos'
    ? { AltLeft: 'command', MetaLeft: 'option', AltRight: 'command', MetaRight: 'option' }
    : { AltLeft: os === 'windows' ? 'win' : 'super', MetaLeft: 'alt' };

interface Props {
  mode: 'edit' | 'new';
  initial: ProfileInput;
  layouts: LayoutsIndex;
  /** Edit mode applies every change at once; new mode waits for "Add keyboard". */
  onChange(input: ProfileInput): void;
  onClose(): void;
  onDuplicate?: () => void;
  onDelete?: () => void;
  onCalibrate?: () => void;
}

export default function SetupSheet({ mode, initial, layouts, onChange, onClose, onDuplicate, onDelete, onCalibrate }: Props) {
  const [v, setV] = useState<ProfileInput>(initial);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const sameKeys = v.keycapLayoutId === v.osLayoutId;
  const swapped = Object.keys(v.modifierSwaps).length > 0;

  const apply = (patch: Partial<ProfileInput>) => {
    const next = { ...v, ...patch };
    // Keycaps follow the layout until the user says they differ.
    if (patch.osLayoutId && sameKeys && !patch.keycapLayoutId) next.keycapLayoutId = patch.osLayoutId;
    setV(next);
    if (mode === 'edit' && next.name.trim()) onChange({ ...next, name: next.name.trim() });
  };

  const changeOs = (os: OS) => {
    const first = layouts.find((l) => l.os === os && l.locale === layouts.find((x) => x.id === v.osLayoutId)?.locale) ?? layouts.find((l) => l.os === os);
    apply({ os, osLayoutId: first?.id ?? v.osLayoutId, keycapLayoutId: sameKeys ? (first?.id ?? v.keycapLayoutId) : v.keycapLayoutId, modifierSwaps: swapped ? swappedSwaps(os) : {} });
  };

  const options = (os?: OS) =>
    layouts
      .filter((l) => !os || l.os === os)
      .map((l) => (
        <option key={l.id} value={l.id}>
          {l.name}
          {l.region ? ` (${l.region})` : ''}
        </option>
      ));

  const q = 'text-sm font-semibold';
  return (
    <form
      aria-label="Keyboard profile"
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (mode === 'new' && v.name.trim()) onChange({ ...v, name: v.name.trim() });
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold">{mode === 'new' ? 'Add a keyboard' : 'Adjust this keyboard'}</h2>
        <Button variant="ghost" onClick={onClose} aria-label="Close">
          Done
        </Button>
      </div>

      <label className="block">
        <span className={q}>Name</span>
        <input aria-label="Name" className={fieldClass} value={v.name} maxLength={60} required onChange={(e) => apply({ name: e.target.value })} />
      </label>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-1.5">
          <p className={q}>Computer</p>
          <Segmented label="Operating system" value={v.os} onChange={changeOs} options={(['macos', 'windows', 'linux'] as const).map((o) => ({ value: o, label: OS_LABELS[o] }))} />
        </div>
        <label className="block">
          <span className={q}>Layout selected in {OS_LABELS[v.os]}</span>
          <select aria-label="OS input source" className={fieldClass} value={v.osLayoutId} onChange={(e) => apply({ osLayoutId: e.target.value })}>
            {options(v.os)}
          </select>
        </label>

        <div className="space-y-1.5">
          <p className={q}>Is there a key between left Shift and Z?</p>
          <Segmented
            label="Physical shape"
            value={v.physicalShape}
            onChange={(physicalShape) => apply({ physicalShape })}
            options={[
              { value: 'ansi', label: 'No (ANSI)' },
              { value: 'iso', label: 'Yes (ISO)' },
              { value: 'jis', label: 'Japanese (JIS)' },
            ]}
          />
        </div>
        <div className="space-y-1.5">
          <p className={q}>Does it have arrow keys?</p>
          <Segmented
            label="Size"
            value={v.formFactor}
            onChange={(formFactor) => apply({ formFactor })}
            options={[
              { value: 'tkl', label: 'Yes (TKL or full)' },
              { value: '60', label: 'No (60%)' },
            ]}
          />
        </div>

        <div className="space-y-2 sm:col-span-2">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4 accent-[var(--accent)]"
              checked={sameKeys}
              onChange={(e) => apply({ keycapLayoutId: e.target.checked ? v.osLayoutId : (layouts.find((l) => l.os === v.os && l.locale === 'en')?.id ?? v.keycapLayoutId) })}
            />
            The printed keys match that layout
          </label>
          {!sameKeys && (
            <label className="block">
              <span className={q}>What is printed on the keys</span>
              <select aria-label="Printed keycaps" className={fieldClass} value={v.keycapLayoutId} onChange={(e) => apply({ keycapLayoutId: e.target.value })}>
                {(['macos', 'windows', 'linux'] as const).map((os) => (
                  <optgroup key={os} label={`${OS_LABELS[os]} legends`}>
                    {options(os)}
                  </optgroup>
                ))}
              </select>
            </label>
          )}
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="size-4 accent-[var(--accent)]" checked={swapped} onChange={(e) => apply({ modifierSwaps: e.target.checked ? swappedSwaps(v.os) : {} })} />
            I swapped Alt and {v.os === 'macos' ? 'Command' : 'the Windows key'} in my OS settings
          </label>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
        {mode === 'new' ? (
          <Button type="submit" variant="primary">
            Add keyboard
          </Button>
        ) : (
          <>
            {onCalibrate && <Button onClick={onCalibrate}>Check with a few key presses</Button>}
            {onDuplicate && <Button onClick={onDuplicate}>Duplicate</Button>}
            {onDelete && !confirmDelete && <Button onClick={() => setConfirmDelete(true)}>Delete</Button>}
            {onDelete && confirmDelete && (
              <>
                <Button variant="danger" onClick={onDelete}>
                  Confirm delete
                </Button>
                <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
                  Keep it
                </Button>
              </>
            )}
          </>
        )}
      </div>
    </form>
  );
}

