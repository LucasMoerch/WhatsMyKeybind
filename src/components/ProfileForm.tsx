import { useId, useState, type FormEvent } from 'react';
import type { ProfileInput } from '../domain/profileStore';
import type { LayoutsIndex, ModifierCode, ModifierSwaps, OS, OsModifierRole } from '../domain/types';
import { Button, fieldClass, OS_LABELS } from './ui';

const swappedSwaps = (os: OS): ModifierSwaps =>
  os === 'macos'
    ? { AltLeft: 'command', MetaLeft: 'option', AltRight: 'command', MetaRight: 'option' }
    : { AltLeft: os === 'windows' ? 'win' : 'super', MetaLeft: 'alt' };

const SWAP_PRESETS: Record<string, { label: string; swaps: (os: OS) => ModifierSwaps }> = {
  none: { label: 'As printed (no remapping)', swaps: () => ({}) },
  swapped: { label: 'Alt and Cmd/Win swapped in OS settings', swaps: swappedSwaps },
};

const CUSTOM_KEYS: ModifierCode[] = ['AltLeft', 'MetaLeft', 'AltRight', 'MetaRight', 'ControlLeft'];
const ROLES_BY_OS: Record<OS, OsModifierRole[]> = {
  macos: ['option', 'command', 'control', 'shift'],
  windows: ['alt', 'altGr', 'win', 'control', 'shift'],
  linux: ['alt', 'altGr', 'super', 'control', 'shift'],
};

function presetFor(swaps: ModifierSwaps, os: OS): string {
  const json = JSON.stringify(swaps);
  for (const [k, p] of Object.entries(SWAP_PRESETS)) if (JSON.stringify(p.swaps(os)) === json) return k;
  return 'custom';
}

export function guessOs(): OS {
  const ua = typeof navigator === 'undefined' ? '' : `${navigator.platform} ${navigator.userAgent}`;
  if (/Mac|iPhone|iPad/.test(ua)) return 'macos';
  if (/Linux|X11|CrOS/.test(ua) && !/Android/.test(ua)) return 'linux';
  return 'windows';
}

export function defaultLayoutFor(os: OS, layouts: LayoutsIndex): string {
  const lang = (typeof navigator === 'undefined' ? 'en' : navigator.language || 'en').split('-')[0]?.toLowerCase() ?? 'en';
  const forOs = layouts.filter((l) => l.os === os);
  const linuxIds: Record<string, string> = { en: 'us', da: 'dk', sv: 'se', nb: 'no', ja: 'jp', ko: 'kr', cs: 'cz', el: 'gr', uk: 'ua' };
  const want = os === 'linux' ? `linux-${linuxIds[lang] ?? lang}` : `${os}-${lang}`;
  return (forOs.find((l) => l.id === want) ?? forOs.find((l) => l.locale === lang) ?? forOs[0])?.id ?? '';
}

export function defaultProfileInput(layouts: LayoutsIndex): ProfileInput {
  const os = guessOs();
  const layoutId = defaultLayoutFor(os, layouts);
  const shape = layouts.find((l) => l.id === layoutId)?.defaultShape ?? 'ansi';
  return { name: 'My keyboard', os, physicalShape: shape, formFactor: 'tkl', keycapLayoutId: layoutId, osLayoutId: layoutId, modifierSwaps: {} };
}

interface Props {
  initial: ProfileInput;
  layouts: LayoutsIndex;
  onSave(input: ProfileInput): void;
  onCancel?: () => void;
}

export function ProfileForm({ initial, layouts, onSave, onCancel }: Props) {
  const [v, setV] = useState<ProfileInput>(initial);
  const [error, setError] = useState<string | null>(null);
  const id = useId();
  const preset = presetFor(v.modifierSwaps, v.os);
  const osLayouts = layouts.filter((l) => l.os === v.os);

  const set = <K extends keyof ProfileInput>(k: K, value: ProfileInput[K]) => setV((cur) => ({ ...cur, [k]: value }));

  const changeOs = (os: OS) => {
    setV((cur) => {
      const keepLayout = layouts.some((l) => l.id === cur.osLayoutId && l.os === os);
      const osLayoutId = keepLayout ? cur.osLayoutId : defaultLayoutFor(os, layouts);
      return { ...cur, os, osLayoutId, modifierSwaps: presetFor(cur.modifierSwaps, cur.os) === 'swapped' ? swappedSwaps(os) : {} };
    });
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!v.name.trim()) {
      setError('Give the profile a name.');
      return;
    }
    try {
      onSave({ ...v, name: v.name.trim() });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save this profile.');
    }
  };

  const groups = (['macos', 'windows', 'linux'] as const).map((os) => ({ os, items: layouts.filter((l) => l.os === os) }));

  return (
    <form aria-label="Keyboard profile" onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
      <label className="text-sm sm:col-span-2">
        Name
        <input aria-label="Name" className={fieldClass} value={v.name} maxLength={60} onChange={(e) => set('name', e.target.value)} required />
      </label>
      <label className="text-sm">
        Operating system
        <select aria-label="Operating system" className={fieldClass} value={v.os} onChange={(e) => changeOs(e.target.value as OS)}>
          {(['macos', 'windows', 'linux'] as const).map((os) => (
            <option key={os} value={os}>
              {OS_LABELS[os]}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm">
        OS input source
        <select aria-label="OS input source" className={fieldClass} value={v.osLayoutId} onChange={(e) => set('osLayoutId', e.target.value)}>
          {osLayouts.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
              {l.region ? ` (${l.region})` : ''}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm">
        Printed keycaps
        <select aria-label="Printed keycaps" className={fieldClass} value={v.keycapLayoutId} onChange={(e) => set('keycapLayoutId', e.target.value)}>
          {groups.map((g) => (
            <optgroup key={g.os} label={`${OS_LABELS[g.os]} legends`}>
              {g.items.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                  {l.region ? ` (${l.region})` : ''}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      <label className="text-sm">
        Physical shape
        <select aria-label="Physical shape" className={fieldClass} value={v.physicalShape} onChange={(e) => set('physicalShape', e.target.value as ProfileInput['physicalShape'])}>
          <option value="ansi">ANSI (wide left Shift, no key left of Z)</option>
          <option value="iso">ISO (tall Enter, key left of Z)</option>
          <option value="jis">JIS (Japanese)</option>
        </select>
      </label>
      <label className="text-sm">
        Size
        <select aria-label="Size" className={fieldClass} value={v.formFactor} onChange={(e) => set('formFactor', e.target.value as ProfileInput['formFactor'])}>
          <option value="tkl">TKL / full size (F-row, arrows)</option>
          <option value="60">60% (Fn layer for arrows, F-keys)</option>
        </select>
      </label>
      <label className="text-sm">
        Modifier remapping
        <select aria-label="Modifier remapping"
          className={fieldClass}
          value={preset}
          onChange={(e) => {
            const p = SWAP_PRESETS[e.target.value];
            if (p) set('modifierSwaps', p.swaps(v.os));
            else set('modifierSwaps', { ...v.modifierSwaps, AltLeft: v.modifierSwaps.AltLeft ?? (v.os === 'macos' ? 'option' : 'alt') });
          }}
        >
          {Object.entries(SWAP_PRESETS).map(([k, p]) => (
            <option key={k} value={k}>
              {p.label}
            </option>
          ))}
          <option value="custom">Custom</option>
        </select>
      </label>
      {preset === 'custom' && (
        <fieldset className="grid gap-2 rounded-md border border-slate-200 p-2 text-sm sm:col-span-2 sm:grid-cols-3 dark:border-slate-700">
          <legend className="px-1">What each physical key does</legend>
          {CUSTOM_KEYS.map((code) => (
            <label key={code} htmlFor={`${id}-${code}`}>
              {code}
              <select
                id={`${id}-${code}`}
                aria-label={code}
                className={fieldClass}
                value={v.modifierSwaps[code] ?? ''}
                onChange={(e) => {
                  const rest = Object.fromEntries(Object.entries(v.modifierSwaps).filter(([k]) => k !== code)) as ModifierSwaps;
                  set('modifierSwaps', e.target.value ? { ...rest, [code]: e.target.value as OsModifierRole } : rest);
                }}
              >
                <option value="">Default</option>
                {ROLES_BY_OS[v.os].map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </fieldset>
      )}
      {error && (
        <p role="alert" className="text-sm text-rose-600 sm:col-span-2">
          {error}
        </p>
      )}
      <div className="flex gap-2 sm:col-span-2">
        <Button type="submit" variant="primary">
          Save profile
        </Button>
        {onCancel && <Button onClick={onCancel}>Cancel</Button>}
      </div>
    </form>
  );
}
