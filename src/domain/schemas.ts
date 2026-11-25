// Zod schemas for everything that crosses a trust boundary: generated data files,
// localStorage, URL hashes and imported JSON. zod/mini keeps the client bundle small.
import * as z from 'zod/mini';
import {
  CALIBRATION_STEP_IDS,
  CATEGORIES,
  FORM_FACTORS,
  LAYERS,
  MODIFIER_CODES,
  MODIFIER_ROLES,
  OSES,
  SHAPES,
  type CalibrationObservation,
  type CalibrationStep,
  type KeyboardProfile,
  type Landmarks,
  type Layout,
  type LayoutsIndex,
  type ProfilesState,
  type SymbolsIndex,
} from './types';

export const OsSchema = z.enum(OSES);
export const ShapeSchema = z.enum(SHAPES);
export const FormFactorSchema = z.enum(FORM_FACTORS);
export const LayerSchema = z.enum(LAYERS);

const nonEmpty = z.string().check(z.minLength(1));
const layoutId = z.string().check(z.regex(/^(macos|windows|linux)-[a-z0-9-]+$/));

export const KeyOutputSchema = z.union([nonEmpty, z.strictObject({ dead: nonEmpty })]);

export const KeyEntrySchema = z.strictObject({
  normal: z.optional(KeyOutputSchema),
  shift: z.optional(KeyOutputSchema),
  alt: z.optional(KeyOutputSchema),
  shiftAlt: z.optional(KeyOutputSchema),
  caps: z.optional(KeyOutputSchema),
});

export const LayoutIndexEntrySchema = z.strictObject({
  id: layoutId,
  os: OsSchema,
  name: nonEmpty,
  locale: nonEmpty,
  region: z.nullable(z.string().check(z.regex(/^([A-Z]{2}|[0-9]{3})$/))),
  defaultShape: ShapeSchema,
  file: z.string().check(z.regex(/^layouts\/[a-z0-9-]+\.json$/)),
});

export const LayoutsIndexSchema = z.array(LayoutIndexEntrySchema).check(
  z.refine((list) => new Set(list.map((l) => l.id)).size === list.length, 'layout ids must be unique'),
);

export const LayoutSchema = z.strictObject({
  id: layoutId,
  os: OsSchema,
  name: nonEmpty,
  locale: nonEmpty,
  keys: z.record(z.string().check(z.regex(/^[A-Z][A-Za-z0-9]+$/)), KeyEntrySchema),
  deadKeys: z.record(nonEmpty, z.record(nonEmpty, nonEmpty)),
  source: z.strictObject({
    kind: z.enum(['cldr', 'xkb']),
    ref: nonEmpty,
    file: nonEmpty,
  }),
});

export const SymbolEntrySchema = z.strictObject({
  c: nonEmpty,
  cp: z.string().check(z.regex(/^[0-9A-F]{4,6}$/)),
  n: nonEmpty,
  a: z.array(nonEmpty),
  g: z.array(z.enum(CATEGORIES)),
});
export const SymbolsIndexSchema = z.array(SymbolEntrySchema);

export const LandmarksSchema = z.strictObject({
  codes: z.array(nonEmpty),
  layouts: z.record(layoutId, z.strictObject({ n: z.array(z.string()), s: z.array(z.string()) })),
});

export const ModifierSwapsSchema = z.partialRecord(z.enum(MODIFIER_CODES), z.enum(MODIFIER_ROLES));

export const KeyboardProfileSchema = z.strictObject({
  id: z.string().check(z.minLength(1), z.maxLength(64)),
  name: z.string().check(z.trim(), z.minLength(1), z.maxLength(60)),
  os: OsSchema,
  physicalShape: ShapeSchema,
  formFactor: FormFactorSchema,
  keycapLayoutId: layoutId,
  osLayoutId: layoutId,
  modifierSwaps: ModifierSwapsSchema,
});

export const ProfilesStateSchema = z
  .strictObject({
    version: z.literal(1),
    activeId: z.nullable(z.string()),
    profiles: z.array(KeyboardProfileSchema).check(z.maxLength(50)),
  })
  .check(
    z.refine((s) => new Set(s.profiles.map((p) => p.id)).size === s.profiles.length, 'profile ids must be unique'),
  );

export const CalibrationStepSchema = z.strictObject({
  id: z.enum(CALIBRATION_STEP_IDS),
  position: z.string().check(z.regex(/^[A-E][0-9]{2}$/)),
  prompt: nonEmpty,
  optional: z.boolean(),
});

export const CalibrationObservationSchema = z.strictObject({
  stepId: z.enum(CALIBRATION_STEP_IDS),
  code: z.string(),
  key: z.string(),
  shiftKey: z.boolean(),
  skipped: z.boolean(),
});

// Compile-time guard: if a schema and its hand-written type drift apart, typecheck fails.
type Equals<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
type Assert<T extends true> = T;
export type SchemaTypeChecks = [
  Assert<Equals<z.infer<typeof LayoutsIndexSchema>, LayoutsIndex>>,
  Assert<Equals<z.infer<typeof LayoutSchema>, Layout>>,
  Assert<Equals<z.infer<typeof SymbolsIndexSchema>, SymbolsIndex>>,
  Assert<Equals<z.infer<typeof LandmarksSchema>, Landmarks>>,
  Assert<Equals<z.infer<typeof KeyboardProfileSchema>, KeyboardProfile>>,
  Assert<Equals<z.infer<typeof ProfilesStateSchema>, ProfilesState>>,
  Assert<Equals<z.infer<typeof CalibrationStepSchema>, CalibrationStep>>,
  Assert<Equals<z.infer<typeof CalibrationObservationSchema>, CalibrationObservation>>,
];
