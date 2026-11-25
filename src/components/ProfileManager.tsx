import { useState } from 'react';
import type { KeyboardProfile, LayoutsIndex, ProfilesState } from '../domain/types';
import { defaultProfileInput, ProfileForm } from './ProfileForm';
import { Button, fieldClass, OS_LABELS } from './ui';
import type { ProfileActions } from './useProfiles';

interface Props {
  layouts: LayoutsIndex;
  state: ProfilesState;
  active: KeyboardProfile | null;
  actions: ProfileActions;
  recovered?: boolean;
}

type Mode = { kind: 'view' } | { kind: 'new' } | { kind: 'edit' } | { kind: 'confirmDelete' };

export function ProfileManager({ layouts, state, active, actions, recovered }: Props) {
  const [mode, setMode] = useState<Mode>({ kind: 'view' });
  const empty = state.profiles.length === 0;
  const name = (id: string) => layouts.find((l) => l.id === id)?.name ?? id;

  return (
    <div className="space-y-3">
      {recovered && (
        <p role="status" className="rounded-md bg-amber-50 p-2 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
          Your saved profiles could not be read, so they were set aside and you are starting fresh.
        </p>
      )}
      {!empty && (
        <div className="flex flex-wrap items-end gap-2">
          <label className="min-w-48 flex-1 text-sm">
            Active keyboard
            <select aria-label="Active keyboard" className={fieldClass} value={state.activeId ?? ''} onChange={(e) => actions.setActive(e.target.value)}>
              {state.profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <Button onClick={() => setMode({ kind: 'new' })}>New profile</Button>
          <Button onClick={() => setMode({ kind: 'edit' })} disabled={!active}>
            Edit
          </Button>
          <Button onClick={() => active && actions.duplicate(active.id)} disabled={!active}>
            Duplicate
          </Button>
          <Button onClick={() => setMode({ kind: 'confirmDelete' })} disabled={!active}>
            Delete
          </Button>
        </div>
      )}
      {active && mode.kind === 'view' && (
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {OS_LABELS[active.os]} with <strong>{name(active.osLayoutId)}</strong> input, on a {active.physicalShape.toUpperCase()}{' '}
          {active.formFactor === '60' ? '60%' : 'TKL'} board with {name(active.keycapLayoutId)} keycaps.
        </p>
      )}
      {mode.kind === 'confirmDelete' && active && (
        <div role="group" aria-label="Delete profile" className="flex items-center gap-2 text-sm">
          <span>Delete “{active.name}”?</span>
          <Button
            variant="danger"
            onClick={() => {
              actions.remove(active.id);
              setMode({ kind: 'view' });
            }}
          >
            Confirm delete
          </Button>
          <Button onClick={() => setMode({ kind: 'view' })}>Cancel</Button>
        </div>
      )}
      {empty && mode.kind === 'view' && (
        <div className="space-y-2">
          <p className="text-sm">Add the keyboard you are using. You can add more and switch between them later.</p>
          <Button variant="primary" onClick={() => setMode({ kind: 'new' })}>
            New profile
          </Button>
        </div>
      )}
      {(mode.kind === 'new' || (mode.kind === 'edit' && active)) && (
        <ProfileForm
          key={mode.kind === 'edit' ? active?.id : 'new'}
          layouts={layouts}
          initial={mode.kind === 'edit' && active ? active : defaultProfileInput(layouts)}
          onCancel={() => setMode({ kind: 'view' })}
          onSave={(input) => {
            if (mode.kind === 'edit' && active) actions.update(active.id, input);
            else actions.create(input);
            setMode({ kind: 'view' });
          }}
        />
      )}
    </div>
  );
}
