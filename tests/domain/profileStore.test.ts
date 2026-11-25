import { beforeEach, describe, expect, it } from 'vitest';
import { STORAGE_KEY, createProfileStore, decodeHash, encodeHash } from '../../src/domain/profileStore';
import type { ProfilesState } from '../../src/domain/types';
import { profile } from '../helpers';

const input = {
  name: 'Wooting 60HE US ANSI',
  os: 'macos' as const,
  physicalShape: 'ansi' as const,
  formFactor: '60' as const,
  keycapLayoutId: 'macos-en',
  osLayoutId: 'macos-da',
  modifierSwaps: {},
};

describe('ProfileStore', () => {
  beforeEach(() => localStorage.clear());

  it('D-STORE-1 create, update, duplicate, delete and switch persist', () => {
    const store = createProfileStore(localStorage);
    const a = store.create(input);
    const b = store.create({ ...input, name: 'MacBook Built-in Danish ISO', physicalShape: 'iso' });
    expect(store.load().state.activeId).toBe(b.id);
    store.setActive(a.id);
    store.update(a.id, { name: 'Wooting renamed' });
    const copy = store.duplicate(a.id);
    expect(copy.name).toBe('Wooting renamed (copy)');
    expect(copy.id).not.toBe(a.id);

    const reloaded = createProfileStore(localStorage).load();
    expect(reloaded.recovered).toBe(false);
    expect(reloaded.state.profiles.map((p) => p.name)).toEqual(['Wooting renamed', 'MacBook Built-in Danish ISO', 'Wooting renamed (copy)']);
    expect(reloaded.state.activeId).toBe(copy.id);

    store.remove(copy.id);
    const afterDelete = store.load().state;
    expect(afterDelete.profiles).toHaveLength(2);
    // deleting the active profile falls back to the first remaining one
    expect(afterDelete.activeId).toBe(a.id);
  });

  it('D-STORE-1 rejects invalid profile input', () => {
    const store = createProfileStore(localStorage);
    expect(() => store.create({ ...input, name: '   ' })).toThrow();
    expect(store.load().state.profiles).toHaveLength(0);
  });

  it('D-STORE-2 corrupt JSON loads as an empty store and keeps a backup', () => {
    localStorage.setItem(STORAGE_KEY, '{not json');
    const r = createProfileStore(localStorage).load();
    expect(r.recovered).toBe(true);
    expect(r.state.profiles).toEqual([]);
    expect(localStorage.getItem(`${STORAGE_KEY}.corrupt`)).toBe('{not json');
  });

  it('D-STORE-2 schema-invalid data loads as an empty store', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, activeId: null, profiles: [{ id: 'x', name: 'bad', os: 'beos' }] }));
    const r = createProfileStore(localStorage).load();
    expect(r.recovered).toBe(true);
    expect(r.state.profiles).toEqual([]);
  });

  it('D-STORE-3 URL hash round-trips, including non-ASCII names', () => {
    const state: ProfilesState = {
      version: 1,
      activeId: 'p1',
      profiles: [profile({ name: 'Tastatur æøå @ { } 😀' }), profile({ id: 'p2', name: 'Wooting', modifierSwaps: { AltLeft: 'command' } })],
    };
    const hash = encodeHash(state);
    expect(hash.startsWith('#s=')).toBe(true);
    expect(hash).toMatch(/^#s=[A-Za-z0-9_-]+$/);
    expect(decodeHash(hash)).toEqual(state);
  });

  it('D-STORE-4 an invalid hash is rejected and stored profiles are untouched', () => {
    const store = createProfileStore(localStorage);
    store.create(input);
    expect(decodeHash('#s=@@@')).toBeNull();
    expect(decodeHash('#s=' + btoa('{"version":2}'))).toBeNull();
    expect(decodeHash('#other')).toBeNull();
    expect(store.load().state.profiles).toHaveLength(1);
  });

  it('imports by merging on id, incoming wins', () => {
    const store = createProfileStore(localStorage);
    const a = store.create(input);
    store.importState({ version: 1, activeId: a.id, profiles: [{ ...a, name: 'From link' }, profile({ id: 'zz', name: 'New' })] });
    const s = store.load().state;
    expect(s.profiles.map((p) => p.name)).toEqual(['From link', 'New']);
    expect(s.activeId).toBe(a.id);
  });
});
