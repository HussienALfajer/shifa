// Shapes of vitals (spec A-07 criteria 8–10, 43–45; slice A-07-03; the A-07 screen contract's
// `VitalsSet`), apart from the routes so a visit and the error envelope can carry them. Every value,
// bound and BMI is a decimal string, never a JSON number (OD-214). The names, scales and limits are
// @shifa/clinical-templates', which the server checks with (a test compares the lists).
import { z } from 'zod';

const Stamp = z.iso.datetime();

/** mmHg, mmHg, /min, °C (one place), kg (one place), cm, %. */
export const VitalName = z
  .enum(['systolic', 'diastolic', 'pulse', 'temperature', 'weight', 'height', 'spo2'])
  .meta({ id: 'VitalName' });
export type VitalName = z.infer<typeof VitalName>;

/** What a reference range marks: weight and height have none, BMI has one. */
export const RangedVital = z
  .enum(['systolic', 'diastolic', 'pulse', 'temperature', 'spo2', 'bmi'])
  .meta({ id: 'RangedVital' });
export type RangedVital = z.infer<typeof RangedVital>;

/** «طبيعي», «مرتفع», «منخفض»; `unclassified`: no range for the age band (gap 26). */
export const VitalMark = z
  .enum(['normal', 'high', 'low', 'unclassified'])
  .meta({ id: 'VitalMark' });
export type VitalMark = z.infer<typeof VitalMark>;

/** Each value measured, as a decimal string with the vital's places; null when not taken. */
export const VitalValues = z
  .object({
    systolic: z.string().nullable(),
    diastolic: z.string().nullable(),
    pulse: z.string().nullable(),
    temperature: z.string().nullable(),
    weight: z.string().nullable(),
    height: z.string().nullable(),
    spo2: z.string().nullable(),
  })
  .meta({ id: 'VitalValues' });
export type VitalValues = z.infer<typeof VitalValues>;

/** The mark of each value as recorded, by the ranges of that moment (gap 25); null: no value. */
export const VitalMarks = z
  .object({
    systolic: VitalMark.nullable(),
    diastolic: VitalMark.nullable(),
    pulse: VitalMark.nullable(),
    temperature: VitalMark.nullable(),
    spo2: VitalMark.nullable(),
    bmi: VitalMark.nullable(),
  })
  .meta({ id: 'VitalMarks' });
export type VitalMarks = z.infer<typeof VitalMarks>;

export const BmiCategory = z
  .enum(['underweight', 'normal', 'overweight', 'obese'])
  .meta({ id: 'BmiCategory' });
export type BmiCategory = z.infer<typeof BmiCategory>;

/** Computed by the server from the set's weight and height; no category under 18 (gap 16). */
export const VitalBmi = z
  .object({
    value: z.string(),
    formulaVersion: z.int().min(1),
    category: BmiCategory.nullable(),
  })
  .meta({ id: 'VitalBmi' });
export type VitalBmi = z.infer<typeof VitalBmi>;

/** Which ranges marked the set: the platform's version, or the clinic's settings version. */
export const VitalRangeSetRef = z
  .object({
    source: z.enum(['platform', 'clinic']).meta({ id: 'VitalRangeSetSource' }),
    version: z.string(),
  })
  .meta({ id: 'VitalRangeSetRef' });

export const VitalRecorder = z
  .object({ memberId: z.uuid(), name: z.string() })
  .meta({ id: 'VitalRecorder' });

/** One set of vitals of a visit (criterion 10). */
export const VitalsSet = z
  .object({
    id: z.uuid(),
    takenAt: Stamp,
    recordedBy: VitalRecorder,
    values: VitalValues,
    /** Null without both a weight and a height. */
    bmi: VitalBmi.nullable(),
    marks: VitalMarks,
    rangeSet: VitalRangeSetRef,
    /** «بعد المزامنة»: kept on the device while offline and sent later (criterion 43). */
    syncedLate: z.boolean(),
    version: z.int().min(1),
  })
  .meta({ id: 'VitalsSet' });
export type VitalsSet = z.infer<typeof VitalsSet>;

/** A value outside the plausible limits: which, and the limits (only with `vital_implausible`). */
export const VitalOutsideLimits = z
  .object({ name: VitalName, min: z.string(), max: z.string() })
  .meta({ id: 'VitalOutsideLimits' });
export type VitalOutsideLimits = z.infer<typeof VitalOutsideLimits>;
