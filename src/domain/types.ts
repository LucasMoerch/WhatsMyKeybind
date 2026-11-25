// Plain TypeScript contracts. schemas.ts mirrors these with Zod and a compile-time
// check makes sure the two never drift apart. See SPEC.md section 3.

export const OSES = ['macos', 'windows', 'linux'] as const;
export type OS = (typeof OSES)[number];

export const SHAPES = ['ansi', 'iso', 'jis'] as const;
export type PhysicalShape = (typeof SHAPES)[number];

export const FORM_FACTORS = ['60', 'tkl'] as const;
export type FormFactor = (typeof FORM_FACTORS)[number];

export const LAYERS = ['normal', 'shift', 'alt', 'shiftAlt', 'caps'] as const;
export type Layer = (typeof LAYERS)[number];

/** A DOM KeyboardEvent.code value, e.g. "KeyQ" or "IntlBackslash". */
export type KeyCode = string;

/** ISO 9995 grid position, e.g. "E00" or "C12". */
export type Position = string;

export type KeyOutput = string | { dead: string };
export type KeyEntry = Partial<Record<Layer, KeyOutput>>;

export interface LayoutIndexEntry {
  id: string;
  os: OS;
  name: string;
  locale: string;
  region: string | null;
  defaultShape: PhysicalShape;
  file: string;
}
export type LayoutsIndex = LayoutIndexEntry[];

export interface LayoutSource {
  kind: 'cldr' | 'xkb';
  ref: string;
  file: string;
}

export interface Layout {
  id: string;
  os: OS;
  name: string;
  locale: string;
  keys: Record<KeyCode, KeyEntry>;
  deadKeys: Record<string, Record<string, string>>;
  source: LayoutSource;
}

export const CATEGORIES = [
  'punctuation',
  'brackets',
  'quotes',
  'currency',
  'nordic',
  'accented',
  'math',
  'arrows',
  'typography',
  'greek',
  'technical',
  'superscript',
] as const;
export type Category = (typeof CATEGORIES)[number];

export interface SymbolEntry {
  c: string;
  cp: string;
  n: string;
  a: string[];
  g: Category[];
}
export type SymbolsIndex = SymbolEntry[];

export interface Landmarks {
  codes: KeyCode[];
  layouts: Record<string, { n: string[]; s: string[] }>;
}

export const MODIFIER_ROLES = [
  'shift',
  'control',
  'option',
  'command',
  'fn',
  'alt',
  'altGr',
  'win',
  'super',
] as const;
export type OsModifierRole = (typeof MODIFIER_ROLES)[number];

export const MODIFIER_CODES = [
  'ShiftLeft',
  'ShiftRight',
  'ControlLeft',
  'ControlRight',
  'AltLeft',
  'AltRight',
  'MetaLeft',
  'MetaRight',
  'CapsLock',
] as const;
export type ModifierCode = (typeof MODIFIER_CODES)[number];

export type ModifierSwaps = Partial<Record<ModifierCode, OsModifierRole>>;

export interface KeyboardProfile {
  id: string;
  name: string;
  os: OS;
  physicalShape: PhysicalShape;
  formFactor: FormFactor;
  keycapLayoutId: string;
  osLayoutId: string;
  modifierSwaps: ModifierSwaps;
}

export interface ProfilesState {
  version: 1;
  activeId: string | null;
  profiles: KeyboardProfile[];
}

export const CALIBRATION_STEP_IDS = ['topLeft', 'leftOfZ', 'rightOfP', 'rightOfL'] as const;
export type CalibrationStepId = (typeof CALIBRATION_STEP_IDS)[number];

export interface CalibrationStep {
  id: CalibrationStepId;
  position: Position;
  prompt: string;
  optional: boolean;
}

export interface CalibrationObservation {
  stepId: CalibrationStepId;
  code: string;
  key: string;
  shiftKey: boolean;
  skipped: boolean;
}

export type Mismatch =
  | { kind: 'macIsoSwap' }
  | { kind: 'shapeConflict'; expected: PhysicalShape; observed: PhysicalShape }
  | { kind: 'unreachableKeys'; layoutId: string; codes: string[]; chars: string[] };

export interface CalibrationResult {
  shape: PhysicalShape;
  candidates: { id: string; score: number }[];
  mismatches: Mismatch[];
}

export interface PhysicalModifier {
  code: ModifierCode | 'Fn';
  role: OsModifierRole | 'capsLock';
  label: string;
}

export interface KeyStroke {
  code: KeyCode;
  layer: Layer;
  modifiers: PhysicalModifier[];
  keyLabel: string;
  fnHint: string | null;
}

export type Resolution =
  | { kind: 'direct'; cost: number; stroke: KeyStroke }
  | { kind: 'deadKey'; cost: number; dead: string; steps: [KeyStroke, KeyStroke] }
  | { kind: 'unicode'; cost: number; os: OS; codepoint: string; steps: string[]; notes: string[] };

export interface ResolveResult {
  char: string;
  options: Resolution[];
  unreachable: { code: KeyCode; layer: Layer }[];
}
