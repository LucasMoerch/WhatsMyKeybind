// Chromium can read the active keyboard layout directly. Other browsers can't,
// so this resolves to null there and callers fall back to asking.
interface LayoutMapLike {
  forEach(cb: (value: string, key: string) => void): void;
}
type KeyboardApi = { getLayoutMap?: () => Promise<LayoutMapLike> };

export async function chromiumLayoutMap(): Promise<Map<string, string> | null> {
  const api = (navigator as Navigator & { keyboard?: KeyboardApi }).keyboard;
  if (!api?.getLayoutMap) return null;
  try {
    const raw = await api.getLayoutMap();
    const map = new Map<string, string>();
    raw.forEach((v, k) => map.set(k, v));
    return map;
  } catch {
    return null;
  }
}
