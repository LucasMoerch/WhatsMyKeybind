// Modifier roles: what a physical modifier key does under a given OS, after the
// user's own remapping. See SPEC.md 3.6.
import { physicalCodes } from './geometry';
import type { KeyboardProfile, ModifierCode, OS, OsModifierRole, PhysicalModifier, PhysicalShape } from './types';

// Left-hand keys first: when two keys share a role, we point at the left one.
export const MODIFIER_ORDER: readonly ModifierCode[] = [
  'ShiftLeft',
  'ControlLeft',
  'AltLeft',
  'MetaLeft',
  'ShiftRight',
  'ControlRight',
  'AltRight',
  'MetaRight',
];

export function defaultRole(os: OS, code: ModifierCode): OsModifierRole | null {
  switch (code) {
    case 'ShiftLeft':
    case 'ShiftRight':
      return 'shift';
    case 'ControlLeft':
    case 'ControlRight':
      return 'control';
    case 'AltLeft':
      return os === 'macos' ? 'option' : 'alt';
    case 'AltRight':
      return os === 'macos' ? 'option' : 'altGr';
    case 'MetaLeft':
    case 'MetaRight':
      return os === 'macos' ? 'command' : os === 'windows' ? 'win' : 'super';
    case 'CapsLock':
      return null;
  }
}

export function effectiveRole(profile: KeyboardProfile, code: ModifierCode): OsModifierRole | null {
  return profile.modifierSwaps[code] ?? defaultRole(profile.os, code);
}

export function roleLabel(role: OsModifierRole | 'capsLock', os: OS): string {
  switch (role) {
    case 'shift':
      return 'Shift';
    case 'control':
      return os === 'macos' ? 'Control' : 'Ctrl';
    case 'option':
      return 'Option';
    case 'command':
      return 'Command';
    case 'fn':
      return 'Fn';
    case 'alt':
      return 'Alt';
    case 'altGr':
      return 'AltGr';
    case 'win':
      return 'Win';
    case 'super':
      return 'Super';
    case 'capsLock':
      return 'Caps Lock';
  }
}

/** The legend printed on a modifier keycap, for keycaps made for `keycapOs`. */
export function keycapModifierLabel(code: string, keycapOs: OS, shape: PhysicalShape): string {
  const mac = keycapOs === 'macos';
  switch (code) {
    case 'ShiftLeft':
    case 'ShiftRight':
      return 'Shift';
    case 'ControlLeft':
    case 'ControlRight':
      return mac ? 'Control' : 'Ctrl';
    case 'AltLeft':
      return mac ? 'Option' : 'Alt';
    case 'AltRight':
      return mac ? 'Option' : shape === 'ansi' ? 'Alt' : 'AltGr';
    case 'MetaLeft':
    case 'MetaRight':
      return mac ? 'Command' : keycapOs === 'linux' ? 'Super' : 'Win';
    case 'CapsLock':
      return 'Caps Lock';
    default:
      return code;
  }
}

/** First physical key (left before right) that currently acts as `role`, or null. */
export function physicalForRole(profile: KeyboardProfile, role: OsModifierRole): ModifierCode | null {
  const present = physicalCodes({ os: profile.os, shape: profile.physicalShape, formFactor: profile.formFactor });
  for (const code of MODIFIER_ORDER) {
    if (present.has(code) && effectiveRole(profile, code) === role) return code;
  }
  return null;
}

/**
 * Physical keys to hold for a set of OS roles, labelled with the user's keycap legends.
 * AltGr on Windows falls back to Ctrl + Alt when no key carries AltGr.
 */
export function physicalModifiers(profile: KeyboardProfile, roles: OsModifierRole[], keycapOs: OS): PhysicalModifier[] {
  const out: PhysicalModifier[] = [];
  for (const role of roles) {
    const code = physicalForRole(profile, role);
    if (code) {
      out.push({ code, role, label: keycapModifierLabel(code, keycapOs, profile.physicalShape) });
      continue;
    }
    if (role === 'altGr' && profile.os === 'windows') {
      const ctrl = physicalForRole(profile, 'control');
      const alt = physicalForRole(profile, 'alt');
      if (ctrl && alt) {
        out.push({ code: ctrl, role: 'control', label: keycapModifierLabel(ctrl, keycapOs, profile.physicalShape) });
        out.push({ code: alt, role: 'alt', label: keycapModifierLabel(alt, keycapOs, profile.physicalShape) });
        continue;
      }
    }
    const fallbackCode: ModifierCode = role === 'shift' ? 'ShiftLeft' : role === 'altGr' ? 'AltRight' : 'AltLeft';
    out.push({ code: fallbackCode, role, label: `${roleLabel(role, profile.os)} (remapped away)` });
  }
  return out;
}
