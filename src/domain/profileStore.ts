// localStorage-backed profile store with Zod validation, plus the URL hash codec.
// See SPEC.md 3.7.
import { KeyboardProfileSchema, ProfilesStateSchema } from './schemas';
import type { KeyboardProfile, ProfilesState } from './types';

export const STORAGE_KEY = 'wmk.profiles.v1';
const HASH_PREFIX = '#s=';

export type ProfileInput = Omit<KeyboardProfile, 'id'>;

export function emptyState(): ProfilesState {
  return { version: 1, activeId: null, profiles: [] };
}

function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function fixActive(state: ProfilesState): ProfilesState {
  if (state.activeId && state.profiles.some((p) => p.id === state.activeId)) return state;
  return { ...state, activeId: state.profiles[0]?.id ?? null };
}

export interface LoadResult {
  state: ProfilesState;
  /** True when stored data was unreadable and has been set aside. */
  recovered: boolean;
}

export function createProfileStore(storage: Storage) {
  const read = (): LoadResult => {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw === null) return { state: emptyState(), recovered: false };
    try {
      const parsed = ProfilesStateSchema.safeParse(JSON.parse(raw));
      if (parsed.success) return { state: fixActive(parsed.data), recovered: false };
    } catch {
      // fall through to recovery
    }
    // Keep the bad value around so nothing the user had is silently destroyed.
    storage.setItem(`${STORAGE_KEY}.corrupt`, raw);
    return { state: emptyState(), recovered: true };
  };

  const write = (state: ProfilesState): ProfilesState => {
    const valid = ProfilesStateSchema.parse(fixActive(state));
    storage.setItem(STORAGE_KEY, JSON.stringify(valid));
    return valid;
  };

  const get = (state: ProfilesState, id: string): KeyboardProfile => {
    const p = state.profiles.find((x) => x.id === id);
    if (!p) throw new Error(`No profile with id ${id}`);
    return p;
  };

  return {
    load: read,
    save: write,
    create(input: ProfileInput): KeyboardProfile {
      const profile = KeyboardProfileSchema.parse({ ...input, id: newId() });
      const { state } = read();
      write({ ...state, profiles: [...state.profiles, profile], activeId: profile.id });
      return profile;
    },
    update(id: string, patch: Partial<ProfileInput>): KeyboardProfile {
      const { state } = read();
      const updated = KeyboardProfileSchema.parse({ ...get(state, id), ...patch, id });
      write({ ...state, profiles: state.profiles.map((p) => (p.id === id ? updated : p)) });
      return updated;
    },
    duplicate(id: string): KeyboardProfile {
      const { state } = read();
      const source = get(state, id);
      const copy = KeyboardProfileSchema.parse({ ...source, id: newId(), name: `${source.name} (copy)`.slice(0, 60) });
      write({ ...state, profiles: [...state.profiles, copy], activeId: copy.id });
      return copy;
    },
    remove(id: string): void {
      const { state } = read();
      const profiles = state.profiles.filter((p) => p.id !== id);
      write({ ...state, profiles, activeId: state.activeId === id ? (profiles[0]?.id ?? null) : state.activeId });
    },
    setActive(id: string): void {
      const { state } = read();
      get(state, id);
      write({ ...state, activeId: id });
    },
    /** Merge profiles by id; incoming wins. */
    importState(incoming: ProfilesState): ProfilesState {
      const valid = ProfilesStateSchema.parse(incoming);
      const { state } = read();
      const byId = new Map(state.profiles.map((p) => [p.id, p]));
      for (const p of valid.profiles) byId.set(p.id, p);
      return write({ version: 1, profiles: [...byId.values()], activeId: valid.activeId ?? state.activeId });
    },
  };
}

export type ProfileStore = ReturnType<typeof createProfileStore>;

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(s: string): string {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

export function encodeHash(state: ProfilesState): string {
  return HASH_PREFIX + toBase64Url(JSON.stringify(ProfilesStateSchema.parse(state)));
}

export function decodeHash(hash: string): ProfilesState | null {
  if (!hash.startsWith(HASH_PREFIX)) return null;
  try {
    const parsed = ProfilesStateSchema.safeParse(JSON.parse(fromBase64Url(hash.slice(HASH_PREFIX.length))));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
