// Vitals as exact decimals (spec A-07 criteria 8, 9, 44; CLN-06, CLN-32; slice A-07-03): the values
// a set may hold, their scale and plausible limits, the range mark and BMI v1. Pure and shared, so
// the dialog shows while typing what the server will store. A value is a decimal string; every
// calculation is on whole numbers of tenths (bigint), never a float.

export const VITALS = [
  'systolic',
  'diastolic',
  'pulse',
  'temperature',
  'weight',
  'height',
  'spo2',
] as const;
export type Vital = (typeof VITALS)[number];

/** What a reference range marks: the measured values except weight and height, and BMI. */
export const RANGED_VITALS = [
  'systolic',
  'diastolic',
  'pulse',
  'temperature',
  'spo2',
  'bmi',
] as const;
export type RangedVital = (typeof RANGED_VITALS)[number];

export const VITAL_BANDS = ['infant', 'child', 'adult'] as const;
export type VitalBand = (typeof VITAL_BANDS)[number];

export interface VitalRule {
  /** Decimal places a value may have (0 or 1). */
  readonly scale: 0 | 1;
  /** Plausible limits, both included: a value outside is refused, whatever the clinic's ranges. */
  readonly min: string;
  readonly max: string;
}

/** mmHg, mmHg, /min, °C, kg, cm, %; BMI's rule bounds only the ranges a clinic sets. */
export const VITAL_RULES: Readonly<Record<Vital | 'bmi', VitalRule>> = {
  systolic: { scale: 0, min: '40', max: '300' },
  diastolic: { scale: 0, min: '20', max: '200' },
  pulse: { scale: 0, min: '20', max: '250' },
  temperature: { scale: 1, min: '25.0', max: '45.0' },
  weight: { scale: 1, min: '0.3', max: '400.0' },
  height: { scale: 0, min: '20', max: '250' },
  spo2: { scale: 0, min: '40', max: '100' },
  bmi: { scale: 1, min: '5.0', max: '100.0' },
};

const DECIMAL = /^(0|[1-9]\d{0,4})(?:\.(\d))?$/;

/** The value in tenths, or null when `text` is not a decimal string of at most one place. */
export function tenths(text: string): bigint | null {
  const match = DECIMAL.exec(text);
  if (!match) return null;
  return BigInt(match[1] ?? '0') * 10n + BigInt(match[2] ?? '0');
}

function tenthsOf(text: string): bigint {
  const value = tenths(text);
  if (value === null) throw new Error('not a decimal of one place');
  return value;
}

/** Tenths as a decimal string with `scale` places (whole values must be whole). */
function textOf(value: bigint, scale: 0 | 1): string {
  const whole = String(value / 10n);
  return scale === 0 ? whole : `${whole}.${String(value % 10n)}`;
}

export type VitalProblem = 'scale' | 'implausible';

/** Why `text` is no value of `vital`, or null when it is one. */
export function vitalProblem(vital: Vital | 'bmi', text: string): VitalProblem | null {
  const rule = VITAL_RULES[vital];
  const value = tenths(text);
  if (value === null || (rule.scale === 0 && text.includes('.'))) return 'scale';
  return value < tenthsOf(rule.min) || value > tenthsOf(rule.max) ? 'implausible' : null;
}

/** `text` with exactly the places of `vital`: «37» of temperature is «37.0». */
export const canonicalVital = (vital: Vital | 'bmi', text: string): string =>
  textOf(tenthsOf(text), VITAL_RULES[vital].scale);

export interface VitalRange {
  readonly low: string;
  readonly high: string;
}

/** «طبيعي», «مرتفع», «منخفض»; `unclassified`: no range for the age band yet (gap 26). */
export type VitalMark = 'normal' | 'high' | 'low' | 'unclassified';

/** The bounds belong to the range. */
export function markOf(text: string, range: VitalRange | null): VitalMark {
  if (!range) return 'unclassified';
  const value = tenthsOf(text);
  if (value < tenthsOf(range.low)) return 'low';
  return value > tenthsOf(range.high) ? 'high' : 'normal';
}

/** Raised with any change of `bmiOf` or `bmiCategory`; stored with every result (CLN-32). */
export const BMI_FORMULA_VERSION = 1;

/** kg ÷ m², to one place, half up. */
export function bmiOf(weightKg: string, heightCm: string): string {
  const weight = tenthsOf(weightKg);
  const height = tenthsOf(heightCm) / 10n;
  if (height === 0n) throw new Error('no height');
  // Tenths of BMI: weight(0.1 kg) ÷ height(cm)² × 10,000.
  const squared = height * height;
  return textOf((2n * weight * 10_000n + squared) / (2n * squared), 1);
}

export type BmiCategory = 'underweight' | 'normal' | 'overweight' | 'obese';

/** WHO's adult categories; null under 18, whose BMI is read on an age chart (criterion 44). */
export function bmiCategory(bmi: string, band: VitalBand): BmiCategory | null {
  if (band !== 'adult') return null;
  const value = tenthsOf(bmi);
  if (value < 185n) return 'underweight';
  if (value < 250n) return 'normal';
  return value < 300n ? 'overweight' : 'obese';
}
