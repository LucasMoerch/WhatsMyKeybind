import { useCallback, useMemo, useState } from 'react';
import { createProfileStore, type ProfileInput } from '../domain/profileStore';
import type { KeyboardProfile, ProfilesState } from '../domain/types';

export interface ProfileActions {
  create(input: ProfileInput): KeyboardProfile;
  update(id: string, patch: Partial<ProfileInput>): void;
  duplicate(id: string): void;
  remove(id: string): void;
  setActive(id: string): void;
  importState(state: ProfilesState): void;
}

export function useProfiles(storage: Storage) {
  const store = useMemo(() => createProfileStore(storage), [storage]);
  const [initial] = useState(() => store.load());
  const [state, setState] = useState<ProfilesState>(initial.state);
  const refresh = useCallback(() => setState(store.load().state), [store]);

  const actions = useMemo<ProfileActions>(
    () => ({
      create: (input) => {
        const p = store.create(input);
        refresh();
        return p;
      },
      update: (id, patch) => {
        store.update(id, patch);
        refresh();
      },
      duplicate: (id) => {
        store.duplicate(id);
        refresh();
      },
      remove: (id) => {
        store.remove(id);
        refresh();
      },
      setActive: (id) => {
        store.setActive(id);
        refresh();
      },
      importState: (incoming) => {
        store.importState(incoming);
        refresh();
      },
    }),
    [store, refresh],
  );

  const active = state.profiles.find((p) => p.id === state.activeId) ?? null;
  return { state, active, actions, recovered: initial.recovered };
}
