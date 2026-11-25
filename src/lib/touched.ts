// Profiles the user has edited by hand. Automatic guesses never overwrite those.
const KEY = 'wmk.touched.v1';

function read(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function isTouched(id: string): boolean {
  return read().includes(id);
}

export function markTouched(id: string): void {
  const list = read();
  if (!list.includes(id)) localStorage.setItem(KEY, JSON.stringify([...list, id]));
}

// Set once the first-visit questions have been answered (or skipped).
const ONBOARDED = 'wmk.onboarded.v1';

export function isOnboarded(): boolean {
  try {
    return localStorage.getItem(ONBOARDED) === '1';
  } catch {
    return false;
  }
}

export function markOnboarded(): void {
  try {
    localStorage.setItem(ONBOARDED, '1');
  } catch {
    // Private mode or blocked storage: worst case we ask again next visit.
  }
}
